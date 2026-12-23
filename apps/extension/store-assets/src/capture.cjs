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
const inDays = (n) => new Date(now + n * 24 * h).toISOString();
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
    thread(
      "m2",
      "Sara",
      [["them", "That hike looks amazing, where was it?", 3 * h]],
      {
        insight: {
          summary: "Asked about your hiking photo. Likes being outdoors.",
          interests: ["Hiking", "Photography", "Coffee"],
          vibe: "Curious and warm",
          dateIdeas: ["A short morning hike", "Coffee after a walk"],
          redFlags: ["Has not answered a question about meeting yet"],
          messages: 1,
          at: now,
        },
      },
    ),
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
    thread("m2", "سارة", [["them", "وين كانت هالرحلة؟ شكلها حلو", 3 * h]], {
      insight: {
        summary: "سألت عن صورة رحلتك. تحب الأماكن المفتوحة.",
        interests: ["المشي", "التصوير", "القهوة"],
        vibe: "فضولية ودافئة",
        dateIdeas: ["مشي قصير في الصباح", "قهوة بعد المشي"],
        redFlags: ["لم تجب بعد عن سؤال اللقاء"],
        messages: 1,
        at: now,
      },
    }),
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

const shoot = async (scheme, locale, shots, fresh = false) => {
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
    ({ l, c, a, f }) =>
      chrome.storage.local.set(
        f
          ? { uiLocale: l }
          : {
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
              activity: a,
            },
      ),
    { l: locale, c: DATA[locale], a: ACTIVITY, f: fresh },
  );
  // The build defaults to dark: follow the shot's colour scheme instead, or
  // every "light" shot (and its axe contrast check) is really dark.
  await sw.evaluate(() =>
    chrome.storage.local.set({
      theme: {
        mode: "system",
        color: "orange",
        radius: "medium",
        font: "sans",
      },
    }),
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

// A week of made-up activity for Insights (matrix only).
const ACTIVITY = [];
const WEEK = [3, 0, 5, 2, 0, 4, 1];
const fillActivity = () => {
  WEEK.forEach((n, i) => {
    for (let k = 0; k < n; k += 1)
      ACTIVITY.push({
        kind: ["like", "pass", "sent"][k % 3],
        name: "Demo",
        at: now - (6 - i) * 24 * h - (k + 1) * 600e3,
      });
  });
  ACTIVITY.push({ kind: "date", name: "Demo", at: now - 25 * h });
};

// The matrix needs six or more chats, so the search box shows; new matches
// (no messages) for Matches; a pending and an undated date for Dates.
const MORE = {
  en: [
    thread("m6", "José", [["them", "Tapas on Friday?", 30 * h]], {
      ago: 30 * h,
    }),
    thread("m7", "Zoë", [["me", "How was the concert?", 40 * h]], {
      ago: 40 * h,
    }),
    thread("m8", "Omar", [["them", "Ha, good one", 60 * h]], { ago: 60 * h }),
    thread("m9", "Priya", [["them", "Thursday works for me", 8 * h]], {
      ago: 8 * h,
      date: {
        stage: "proposed",
        at: now - 8 * h,
        when: inDays(5),
        place: "Riverside walk",
      },
    }),
    thread("m10", "Alexandra-Marie", [["them", "Sat 7 pm?", 9 * h]], {
      ago: 9 * h,
      date: { stage: "confirmed", at: now - 9 * h, when: "Sat 7 pm" },
    }),
    thread("n1", "Ines", [], {
      ago: 2 * h,
      draft: {
        text: "Your dog looks like trouble in the best way. What's their name?",
        at: now,
        options: [],
      },
    }),
    thread("n2", "Tara", [], { ago: 5 * h }),
    thread("n3", "Bea", [], { ago: 30 * h }),
  ],
  ar: [
    thread("m6", "أمل", [["them", "كيف كان يومك؟", 30 * h]], { ago: 30 * h }),
    thread("m7", "دانة", [["me", "شو رأيك بالفيلم؟", 40 * h]], { ago: 40 * h }),
    thread("m8", "نور", [["them", "ههه حلوة", 60 * h]], { ago: 60 * h }),
    thread("m9", "ريم", [["them", "الخميس مناسب", 8 * h]], {
      ago: 8 * h,
      date: {
        stage: "proposed",
        at: now - 8 * h,
        when: inDays(5),
        place: "ممشى النهر",
      },
    }),
    thread("m10", "ألكسندرا", [["them", "السبت ٧ مساءً؟", 9 * h]], {
      ago: 9 * h,
      date: { stage: "confirmed", at: now - 9 * h, when: "السبت ٧ مساءً" },
    }),
    thread("n1", "هبة", [], {
      ago: 2 * h,
      draft: {
        text: "كلبك شكله مشاغب بأحلى طريقة. شو اسمه؟",
        at: now,
        options: [],
      },
    }),
    thread("n2", "تالا", [], { ago: 5 * h }),
  ],
};

/** Names of the animations running on the screen right now ("" under reduced motion). */
const running = (p) =>
  p.evaluate(() =>
    (document.querySelector(".yovlo-screen")?.getAnimations() ?? [])
      .map((a) => a.animationName)
      .join(","),
  );

/** Onboarding: the step's main button is the last one on the page. */
const forward = (p) => p.locator("button").last().click();

const matrix = async () => {
  fillActivity();
  DATA.en.push(...MORE.en);
  DATA.ar.push(...MORE.ar);
  const lina = { en: "Lina", ar: "لينا" };
  const last = { en: "Omar", ar: "نور" };
  const sara = { en: "Sara", ar: "سارة" };
  const chatTab = { en: "Chat", ar: "المحادثة" };
  // Button text read from the translations, so a copy change does not break the run.
  const words = (l) =>
    require(
      path.join(
        __dirname,
        `../../../../packages/i18n/src/translations/${l}/extension.json`,
      ),
    );
  const memory = { en: words("en").chat.memory, ar: words("ar").chat.memory };
  const setDay = { en: words("en").dates.setDay, ar: words("ar").dates.setDay };
  // Typed without accent or hamza: the search still finds the name.
  const find = { en: ["jose", "José"], ar: ["امل", "أمل"] };
  for (const scheme of ["light", "dark"])
    for (const locale of ["en", "ar"]) {
      const tag = `${locale}-${scheme}-${width}`;
      await shoot(scheme, locale, [
        [`today-${tag}`, async () => {}],
        [
          `matches-${tag}`,
          (p) =>
            p
              .getByRole("button", {
                name: words(locale).tab.matches,
                exact: true,
              })
              .click(),
        ],
        [`dates-${tag}`, (p) => p.locator("nav button").nth(2).click()],
        [
          // From Dates, "Set day" on the undated date opens the plan screen.
          `plan-${tag}`,
          (p) =>
            p
              .locator("main .yovlo-screen button:has(svg)")
              .filter({ hasText: setDay[locale] })
              .first()
              .click(),
        ],
        [
          `insights-${tag}`,
          async (p) => {
            await p.locator("nav button").first().click();
            await p
              .getByRole("button", {
                name: words(locale).tab.insights,
                exact: true,
              })
              .click();
          },
        ],
        [
          `chats-${tag}`,
          async (p) => {
            await p.locator("nav button").nth(1).click();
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
          `memory-${tag}`,
          async (p) => {
            await p.getByText(memory[locale], { exact: true }).first().click();
          },
        ],
        [
          `notes-${tag}`,
          async (p) => {
            await p.locator("main button").first().click();
            await p.waitForTimeout(400);
            await p.getByText(sara[locale]).first().click();
            await p.waitForTimeout(400);
            await p.getByText(memory[locale], { exact: true }).first().click();
          },
        ],
        [
          `chatback-${tag}`,
          async (p) => {
            await p.getByText(chatTab[locale], { exact: true }).first().click();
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
        ...[0, 1, 2, 3].map((i) => [
          `settings${i}-${tag}`,
          async (p) => {
            if (i === 0) {
              await p.locator('input[type="search"]').fill("");
              await p.locator("header button").last().click();
            }
            const tab = p.getByRole("tab").nth(i);
            if (await tab.count()) await tab.click();
          },
        ]),
        [
          `options-${tag}`,
          async (p) => {
            await p.goto(p.url().replace("sidepanel.html", "options.html"));
            await p.setViewportSize({
              width: Math.max(width, 360) * 2,
              height,
            });
          },
        ],
      ]);
    }
  // First run, on empty storage: every onboarding step.
  for (const scheme of ["light", "dark"])
    for (const locale of ["en", "ar"]) {
      const tag = `${locale}-${scheme}-${width}`;
      await shoot(
        scheme,
        locale,
        [
          [`onb0-${tag}`, async () => {}],
          [
            `onb1-${tag}`,
            async (p) => {
              await p.getByRole("checkbox").first().click();
              await forward(p);
            },
          ],
          [
            `onb2-${tag}`,
            (p) =>
              p
                .locator("section[aria-labelledby=disclosure-title] button")
                .last()
                .click(),
          ],
          [`onb3-${tag}`, forward],
        ],
        true,
      );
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
    ["chats-en", (p) => p.locator("nav button").nth(1).click()],
    ["chat-en", (p) => p.getByText("Lina").first().click()],
  ]);
  await shoot("light", "ar", [
    ["today-ar", async () => {}],
    ["chats-ar", (p) => p.locator("nav button").nth(1).click()],
    ["chat-ar", (p) => p.getByText("لينا").first().click()],
  ]);
  console.log("ok", fs.readdirSync(out));
  report();
})();
