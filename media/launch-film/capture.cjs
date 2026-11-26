// Captures the real YOVLO side panel with fictional demo data, for the launch film.
// Usage: node media/launch-film/capture.cjs <path to apps/extension with a chrome build>
// Writes assets/ui/*.png at 3x. No real people or chats.
const { createRequire } = require("module");
const path = require("path");
const os = require("os");
const fs = require("fs");

const extRoot = path.resolve(process.argv[2] ?? "apps/extension");
const { chromium } = createRequire(path.join(extRoot, "package.json"))(
  "@playwright/test",
);
const out = path.join(__dirname, "assets", "ui");
fs.mkdirSync(out, { recursive: true });

const now = Date.now();
const h = 3600e3;
const at = (ago) => new Date(now - ago).toISOString();
const thread = (matchId, name, messages, extra = {}) => ({
  matchId,
  name,
  updatedAt: now - (extra.ago ?? h),
  messages: messages.map(([role, content, ago]) => ({
    role,
    content,
    sentAt: at(ago),
  })),
  ...extra,
});

const OTHERS = [
  thread("m2", "Sara", [
    ["them", "That hike looks amazing, where was it?", 3 * h],
  ]),
  thread("m4", "Noor", [], {
    preview: { role: "them", content: "New match" },
  }),
  thread(
    "m5",
    "Dana",
    [["me", "Ha, fair point. What got you into climbing?", 52 * h]],
    { ago: 52 * h },
  ),
];

// Next Saturday, 7 pm local. `when` is an ISO date-time.
const saturday = new Date(now);
saturday.setDate(saturday.getDate() + ((6 - saturday.getDay() + 7) % 7 || 7));
saturday.setHours(19, 0, 0, 0);

const DRAFT = "Coffee too. Do you have a favorite spot in town?";

// Before: Lina replied and a draft is ready. After: the date is confirmed.
const BEFORE = [
  thread(
    "m1",
    "Lina",
    [
      ["me", "Hey Lina! Coffee or tea person?", 5 * h],
      ["them", "Coffee, always. What about you?", 2 * h],
    ],
    {
      draft: {
        text: DRAFT,
        at: now,
        options: [
          DRAFT,
          "Same! Flat white or something fancier?",
          "Coffee people get along. Best café you know?",
        ],
      },
    },
  ),
  ...OTHERS,
];

const AFTER = [
  thread(
    "m1",
    "Lina",
    [
      ["me", "Hey Lina! Coffee or tea person?", 30 * h],
      ["them", "Coffee, always. What about you?", 27 * h],
      ["me", DRAFT, 26 * h],
      ["them", "Little Owl Café. Saturday at 7?", 25 * h],
      ["me", "Saturday at 7 it is", 24 * h],
    ],
    {
      date: {
        stage: "confirmed",
        at: now - 24 * h,
        when: saturday.toISOString(),
        place: "Little Owl Café",
      },
    },
  ),
  ...OTHERS,
];

// Element boxes in screenshot pixels (3x), so the film can frame real controls.
const rects = {};
const box = async (page, name, locator) => {
  const b = await locator.first().boundingBox();
  if (!b) throw new Error(`no box for ${name}`);
  rects[name] = [b.x, b.y, b.width, b.height].map((n) => Math.round(n * 3));
};

const shoot = async (conversations, datesDone, shots) => {
  const ext = path.join(extRoot, "build/chrome-mv3");
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "yovlo-film-"));
  const ctx = await chromium.launchPersistentContext(profile, {
    channel: "chromium",
    headless: true,
    colorScheme: "light",
    deviceScaleFactor: 3,
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  });
  try {
    let [sw] = ctx.serviceWorkers();
    if (!sw) sw = await ctx.waitForEvent("serviceworker");
    const id = sw.url().split("/")[2];
    await sw.evaluate(
      ({ c, done }) =>
        chrome.storage.local.set({
          uiLocale: "en",
          settings: {
            onboarded: true,
            intent: "serious",
            actions: {
              swipe: "off",
              chat: "ask",
              followUp: "ask",
              askOut: "ask",
            },
            locale: "en",
          },
          automation: { paused: false },
          goal: {
            text: "",
            targetDates: 2,
            datesDone: done,
            deadline: new Date(Date.now() + 14 * 864e5)
              .toISOString()
              .slice(0, 10),
            createdAt: Date.now(),
          },
          conversations: c,
        }),
      { c: conversations, done: datesDone },
    );
    const page = await ctx.newPage();
    page.on("pageerror", (e) => console.error("pageerror", String(e)));
    await page.setViewportSize({ width: 380, height: 760 });
    await page.goto(`chrome-extension://${id}/sidepanel.html`);
    await page.waitForTimeout(1800);
    // Headless keeps a blank scrollbar gutter; the real side panel overlays it.
    await page.addStyleTag({ content: "html{scrollbar-width:none}" });
    for (const [name, go, target] of shots) {
      await go(page);
      await page.waitForTimeout(700);
      const file = path.join(out, `${name}.png`);
      await page.screenshot({ path: file });
      if (target) await target(page);
    }
  } finally {
    await ctx.close();
    fs.rmSync(profile, { recursive: true, force: true });
  }
};

void (async () => {
  await shoot(BEFORE, 0, [
    [
      "chats",
      (p) => p.locator("nav button").nth(2).click(),
      (p) => box(p, "chats.row", p.getByRole("button", { name: /Lina/ })),
    ],
    [
      "chat",
      (p) => p.getByText("Lina").first().click(),
      async (p) => {
        const card = p
          .getByText("Suggested reply")
          .locator("xpath=ancestor::div[.//textarea][1]");
        await box(
          p,
          "chat.bubble",
          p.getByText("Coffee, always. What about you?"),
        );
        await box(p, "chat.card", card);
        await box(p, "chat.send", p.getByRole("button", { name: "Send" }));
        await box(p, "chat.textarea", card.locator("textarea"));
        const texts = [DRAFT, "Same! Flat white", "Coffee people get along"];
        for (const [i, text] of texts.entries()) {
          const label = card.getByText(text).first();
          const button = label.locator("xpath=ancestor::button[1]");
          const target = (await button.count()) ? button : label;
          await box(p, `chat.option${i + 1}`, target);
        }
      },
    ],
  ]);
  await shoot(AFTER, 1, [
    [
      "dates",
      (p) => p.locator("nav button").nth(3).click(),
      async (p) => {
        await box(
          p,
          "dates.card",
          p
            .getByText("Date with Lina")
            .locator("xpath=ancestor::div[.//button][1]"),
        );
        await box(p, "dates.pill", p.getByText("Confirmed"));
      },
    ],
  ]);
  fs.writeFileSync(
    path.join(out, "rects.json"),
    `${JSON.stringify(rects, null, 2)}
`,
  );
  console.log("ok", fs.readdirSync(out));
})().catch((e) => {
  console.error("CAPTURE FAILED:", e.message);
  process.exit(1);
});
