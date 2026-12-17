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
  // Review runs only (the store set is en and ar).
  es: [
    thread(
      "m1",
      "Lina",
      [
        ["me", "¡Hola Lina! ¿Café o té?", 5 * h],
        ["them", "Café, siempre. ¿Y tú?", 2 * h],
      ],
      {
        draft: {
          text: "Café también. ¿Tienes un sitio favorito en la ciudad?",
          at: now,
          options: ["Café también. ¿Tienes un sitio favorito en la ciudad?"],
        },
      },
    ),
    thread("m2", "Sara", [["them", "¿Dónde fue esa ruta? Qué bonita", 3 * h]]),
    thread(
      "m3",
      "Maya",
      [
        ["me", "¿Sigue en pie el sábado a las 7?", 26 * h],
        ["them", "¡Sí! Nos vemos allí", 25 * h],
      ],
      {
        date: {
          stage: "confirmed",
          at: now - 25 * h,
          when: nextSaturday,
          place: "Café La Lechuza",
        },
      },
    ),
    thread("m4", "Noor", [], {
      preview: { role: "them", content: "Nuevo match" },
    }),
  ],
};

// Store art shows no activity; the review matrix fills a week for Insights.
let ACTIVITY = [];

const shoot = async (scheme, locale, shots) => {
  const ext = path.join(root, "build/chrome-mv3");
  const ctx = await chromium.launchPersistentContext(
    fs.mkdtempSync(path.join(os.tmpdir(), "yovlo-")),
    {
      channel: "chromium",
      headless: true,
      colorScheme: scheme,
      // Still frames: no half-faded screens in shots or contrast checks.
      reducedMotion: process.argv.includes("--motion")
        ? "no-preference"
        : "reduce",
      deviceScaleFactor: 2,
      args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
    },
  );
  let [sw] = ctx.serviceWorkers();
  if (!sw) sw = await ctx.waitForEvent("serviceworker");
  const id = sw.url().split("/")[2];
  await sw.evaluate(
    ({ l, c, a }) =>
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
        activity: a,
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
    { l: locale, c: DATA[locale], a: ACTIVITY },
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

// Saturday + 3 days, 20:00: a second, still pending date.
const later = new Date(new Date(nextSaturday).getTime() + 3 * 24 * h + h);
// A pending date with a day (confirm) and one without (set day), plus a
// new match with a draft ready, for the Dates and Matches screens.
const extra = (names, draftText, place, lines) => [
  thread("m9", names[0], [["them", lines[0], 20 * h]], {
    ago: 20 * h,
    date: {
      stage: "proposed",
      at: now - 20 * h,
      when: later.toISOString(),
      place,
    },
  }),
  thread("m10", names[1], [["me", lines[1], 28 * h]], {
    ago: 28 * h,
    date: { stage: "proposed", at: now - 28 * h, when: "Sat 7 pm" },
  }),
  thread("m11", names[2], [], {
    ago: 4 * h,
    draft: { text: draftText, at: now, options: [draftText] },
  }),
  thread("m12", names[3], [], { ago: 9 * h }),
];

// The matrix needs six or more chats, so the search box shows.
const MORE = {
  es: [
    thread("m6", "José", [["them", "¿Tapas el viernes?", 30 * h]], {
      ago: 30 * h,
    }),
    thread("m7", "Zoë", [["me", "¿Qué tal el concierto?", 40 * h]], {
      ago: 40 * h,
    }),
    thread("m8", "Omar", [["them", "Ja, buena esa", 60 * h]], { ago: 60 * h }),
    ...extra(
      ["Ana", "Lucía", "Inés", "Carla"],
      "¡Hola Inés! Esa foto en la playa, ¿dónde es?",
      "Mercado de San Miguel",
      ["Me parece bien, ¿cuándo?", "¿Cenamos algún día?"],
    ),
  ],
  en: [
    thread("m6", "José", [["them", "Tapas on Friday?", 30 * h]], {
      ago: 30 * h,
    }),
    thread("m7", "Zoë", [["me", "How was the concert?", 40 * h]], {
      ago: 40 * h,
    }),
    thread("m8", "Omar", [["them", "Ha, good one", 60 * h]], { ago: 60 * h }),
    ...extra(
      ["Ana", "Lucy", "Ines", "Carla"],
      "Hi Ines! That beach photo, where is it?",
      "Riverside Market",
      ["Sounds good, when?", "Dinner sometime?"],
    ),
  ],
  ar: [
    thread("m6", "أمل", [["them", "كيف كان يومك؟", 30 * h]], { ago: 30 * h }),
    thread("m7", "دانة", [["me", "شو رأيك بالفيلم؟", 40 * h]], { ago: 40 * h }),
    thread("m8", "نور", [["them", "ههه حلوة", 60 * h]], { ago: 60 * h }),
    ...extra(
      ["ريم", "هالة", "سلمى", "جود"],
      "هلا سلمى! صورة البحر وين كانت؟",
      "سوق المدينة",
      ["حلو، متى؟", "نتعشى مرة؟"],
    ),
  ],
};

/** Names of the animations running on the screen right now ("" under reduced motion). */
const running = (p) =>
  p.evaluate(() =>
    (document.querySelector(".sway-screen")?.getAnimations() ?? [])
      .map((a) => a.animationName)
      .join(","),
  );

const matrix = async () => {
  for (const l of ["en", "es", "ar"]) DATA[l].push(...MORE[l]);
  // A week of activity with quiet days, for the Insights chart.
  ACTIVITY = [
    [0, "like", 6],
    [0, "sent", 2],
    [1, "like", 9],
    [1, "date", 1],
    [3, "pass", 4],
    [3, "sent", 3],
    [5, "like", 5],
  ].flatMap(([day, kind, n]) =>
    Array.from({ length: n }, (_, i) => ({
      kind,
      name: "Lina",
      at: now - day * 24 * h - (i + 1) * 60e3,
    })),
  );
  const lina = { en: "Lina", es: "Lina", ar: "لينا" };
  const last = { en: "Omar", es: "Omar", ar: "نور" };
  const settings = { en: "Settings", es: "Ajustes", ar: "الإعدادات" };
  // Typed without accent or hamza: the search still finds the name.
  const find = {
    en: ["jose", "José"],
    es: ["jose", "José"],
    ar: ["امل", "أمل"],
  };
  for (const scheme of ["light", "dark"])
    for (const locale of ["en", "es", "ar"]) {
      const tag = `${locale}-${scheme}-${width}`;
      await shoot(scheme, locale, [
        [`today-${tag}`, async () => {}],
        [`matches-${tag}`, (p) => p.locator("nav button").nth(1).click()],
        [`dates-${tag}`, (p) => p.locator("nav button").nth(3).click()],
        [`insights-${tag}`, (p) => p.locator("nav button").nth(4).click()],
        [
          `chats-${tag}`,
          async (p) => {
            await p.locator("nav button").nth(2).click();
            console.log("motion", tag, "tab", await running(p));
          },
        ],
        [
          `chat-${tag}`,
          async (p) => {
            // Open a chat from lower down and come back: the list is where it was.
            await p.evaluate(() => window.scrollTo(0, 150));
            const from = await p.evaluate(() => window.scrollY);
            await p.getByText(last[locale]).first().click();
            await p.waitForTimeout(400);
            await p.locator("main button").first().click();
            await p.waitForTimeout(600);
            const to = await p.evaluate(() => window.scrollY);
            console.log("scroll", tag, from, "->", to);
            await p.evaluate(() => window.scrollTo(0, 0));
            await p.getByText(lina[locale]).first().click();
            console.log("motion", tag, "open", await running(p));
          },
        ],
        [
          `search-${tag}`,
          async (p) => {
            await p.locator("main button").first().click();
            await p.locator('input[type="search"]').fill(find[locale][0]);
          },
        ],
        [
          // Open the found chat and come back: the search is still there.
          `search-back-${tag}`,
          async (p) => {
            await p.getByText(find[locale][1]).first().click();
            await p.waitForTimeout(400);
            await p.locator("main button").first().click();
          },
        ],
        [
          `nomatch-${tag}`,
          (p) => p.locator('input[type="search"]').fill("qqq"),
        ],
        [
          // Scrolled down: the pending dates below the next one.
          `dates-rest-${tag}`,
          async (p) => {
            await p.locator("nav button").nth(3).click();
            await p.waitForTimeout(300);
            await p.evaluate(() =>
              window.scrollTo(0, document.body.scrollHeight),
            );
          },
        ],
        [
          `insights-chart-${tag}`,
          async (p) => {
            await p.locator("nav button").nth(4).click();
            await p.waitForTimeout(300);
            await p.getByRole("img").first().scrollIntoViewIfNeeded();
          },
        ],
        [
          `settings-${tag}`,
          (p) =>
            p
              .getByRole("button", { name: settings[locale], exact: true })
              .click(),
        ],
        [
          // The App tab, at the bottom: the danger zone, set apart.
          `settings-app-${tag}`,
          async (p) => {
            await p.getByRole("tab").nth(3).click();
            await p.waitForTimeout(300);
            await p.evaluate(() =>
              window.scrollTo(0, document.body.scrollHeight),
            );
          },
        ],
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
