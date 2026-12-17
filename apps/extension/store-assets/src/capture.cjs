// Captures the real side panel with fictional demo data, for store art.
// Usage (repo root, after `pnpm --filter extension build:chrome`):
//   node apps/extension/store-assets/src/capture.cjs
// Writes store-assets/src/ui/*.png (2x). No real people or chats.
const { createRequire } = require("module");
const path = require("path");
const os = require("os");
const fs = require("fs");

const root = path.resolve(__dirname, "../..");
const { chromium } = createRequire(path.join(root, "package.json"))(
  "@playwright/test",
);
// Review runs: `--out=<dir> --width=320 --matrix` shoots every theme and
// language at that width instead of the store set.
const arg = (name) =>
  process.argv
    .find((a) => a.startsWith(`--${name}`))
    ?.split("=")
    .at(1);
const out = arg("out") ? path.resolve(arg("out")) : path.join(__dirname, "ui");
const width = Number(arg("width") ?? 380);
const height = Number(arg("height") ?? 760);
// The sample date: next Saturday at 19:00 local, stored the way the panel stores it.
const nextSaturday = (() => {
  const d = new Date();
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7));
  d.setHours(19, 0, 0, 0);
  return d.toISOString();
})();
const isMatrix = process.argv.includes("--matrix");
// `--axe` also runs the WCAG 2.2 AA axe scan on every shot and prints what fails.
const isAxe = process.argv.includes("--axe");
const failures = [];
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

const DATA = {
  en: [
    thread(
      "m1",
      "Lina",
      [
        ["me", "Hey Lina! Coffee or tea person?", 5 * h],
        ["them", "Coffee, always. What about you?", 2 * h],
      ],
      {
        draft: {
          text: "Coffee too. Do you have a favorite spot in town?",
          at: now,
          options: [
            "Coffee too. Do you have a favorite spot in town?",
            "Same! Flat white or something fancier?",
            "Coffee people get along. Best café you know?",
          ],
        },
      },
    ),
    thread("m2", "Sara", [
      ["them", "That hike looks amazing, where was it?", 3 * h],
    ]),
    thread(
      "m3",
      "Maya",
      [
        ["me", "Saturday at 7 still good?", 26 * h],
        ["them", "Yes! See you there", 25 * h],
      ],
      {
        date: {
          stage: "confirmed",
          at: now - 25 * h,
          when: nextSaturday,
          place: "Little Owl Café",
        },
      },
    ),
    thread("m4", "Noor", [], {
      preview: { role: "them", content: "New match" },
    }),
    thread(
      "m5",
      "Dana",
      [["me", "Ha, fair point. What got you into climbing?", 52 * h]],
      { ago: 52 * h },
    ),
  ],
  ar: [
    thread(
      "m1",
      "لينا",
      [
        ["me", "هلا لينا! قهوة ولا شاي؟", 5 * h],
        ["them", "قهوة دايمًا. وأنت؟", 2 * h],
      ],
      {
        draft: {
          text: "قهوة أكيد. عندك مكان مفضل بالمدينة؟",
          at: now,
          options: ["قهوة أكيد. عندك مكان مفضل بالمدينة؟"],
        },
      },
    ),
    thread("m2", "سارة", [["them", "وين كانت هالرحلة؟ شكلها حلو", 3 * h]]),
    thread("m3", "مايا", [["them", "نتلاقى السبت الساعة ٧", 25 * h]], {
      date: {
        stage: "confirmed",
        at: now - 25 * h,
        when: nextSaturday,
        place: "مقهى",
      },
    }),
  ],
};

const shoot = async (scheme, locale, shots) => {
  const ext = path.join(root, "build/chrome-mv3");
  const ctx = await chromium.launchPersistentContext(
    fs.mkdtempSync(path.join(os.tmpdir(), "yovlo-")),
    {
      channel: "chromium",
      headless: true,
      colorScheme: scheme,
      deviceScaleFactor: 2,
      args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
    },
  );
  let [sw] = ctx.serviceWorkers();
  if (!sw) sw = await ctx.waitForEvent("serviceworker");
  const id = sw.url().split("/")[2];
  await sw.evaluate(
    ({ l, c }) =>
      chrome.storage.local.set({
        uiLocale: l,
        settings: {
          onboarded: true,
          adult: true,
          riskAccepted: true,
          disclosureAccepted: 1,
          intent: "serious",
          actions: {
            swipe: "auto",
            chat: "auto",
            followUp: "auto",
            askOut: "ask",
          },
          locale: l,
        },
        automation: { paused: false },
        goal: {
          text: "",
          targetDates: 2,
          datesDone: 1,
          deadline: new Date(Date.now() + 14 * 864e5)
            .toISOString()
            .slice(0, 10),
          createdAt: Date.now(),
        },
        conversations: c,
      }),
    { l: locale, c: DATA[locale] },
  );
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.error("pageerror", String(e)));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    console.error("console", m.text().slice(0, 300));
    const arg = m.args()[1];
    if (arg)
      void arg
        .evaluate((e) => (e && e.stack ? e.stack.slice(0, 600) : ""))
        .then((s) => s && console.error("stack", s))
        .catch(() => {});
  });
  await page.setViewportSize({ width, height });
  await page.goto(`chrome-extension://${id}/sidepanel.html`);
  await page.waitForTimeout(1800);
  // Headless keeps a blank scrollbar gutter; the real side panel overlays it.
  await page.addStyleTag({ content: "html{scrollbar-width:none}" });
  for (const [name, go] of shots) {
    await go(page);
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(out, `${name}.png`) });
    if (isAxe) {
      const { AxeBuilder } = require("@axe-core/playwright");
      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      for (const v of violations)
        for (const n of v.nodes)
          failures.push(
            `${name}: ${v.id} ${n.target.join(" ")} ${JSON.stringify(n.any[0]?.data ?? "")}`,
          );
    }
  }
  await ctx.close();
};

const matrix = async () => {
  const lina = { en: "Lina", ar: "لينا" };
  for (const scheme of ["light", "dark"])
    for (const locale of ["en", "ar"]) {
      const tag = `${locale}-${scheme}-${width}`;
      await shoot(scheme, locale, [
        [`today-${tag}`, async () => {}],
        [`matches-${tag}`, (p) => p.locator("nav button").nth(1).click()],
        [`dates-${tag}`, (p) => p.locator("nav button").nth(3).click()],
        [`insights-${tag}`, (p) => p.locator("nav button").nth(4).click()],
        [`chats-${tag}`, (p) => p.locator("nav button").nth(2).click()],
        [`chat-${tag}`, (p) => p.getByText(lina[locale]).first().click()],
      ]);
    }
  console.log("ok", fs.readdirSync(out).length, "files");
};

/** With `--axe`: print what failed and exit non-zero, in every mode. */
const report = () => {
  if (!isAxe) return;
  console.log(failures.length ? failures.join("\n") : "axe: 0 violations");
  if (failures.length) process.exitCode = 1;
};

void (async () => {
  if (isMatrix) {
    await matrix();
    return report();
  }
  await shoot("light", "en", [
    ["today-en", async () => {}],
    ["chats-en", (p) => p.locator("nav button").nth(2).click()],
    ["chat-en", (p) => p.getByText("Lina").first().click()],
  ]);
  await shoot("dark", "ar", [
    ["today-ar", async () => {}],
    ["chats-ar", (p) => p.locator("nav button").nth(2).click()],
    ["chat-ar", (p) => p.getByText("لينا").first().click()],
  ]);
  console.log("ok", fs.readdirSync(out));
  report();
})();
