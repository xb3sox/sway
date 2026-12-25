// Captures the real side panel with fictional demo data, for the store and site pictures.
// Usage (repo root), no secrets and no running website needed:
//   node apps/extension/store-assets/src/capture.cjs
// Builds the panel with test values, answers for the website itself, and writes
// store-assets/src/ui/*.png (2x). `--no-build` reuses the last build.
// `--check` writes nothing here: it takes new captures, draws the pictures from
// the saved ones, compares both with the saved files, names every stale picture
// and exits 1 if there is one.
const { execFileSync } = require("child_process");
const { createRequire } = require("module");
const http = require("http");
const path = require("path");
const os = require("os");
const fs = require("fs");

const root = path.resolve(__dirname, "../..");
const { chromium } = createRequire(path.join(root, "package.json"))(
  "@playwright/test",
);
// Review runs: `--out=<dir> --width=320 --matrix` shoots every theme at that
// width, in English and Arabic, instead of the store set.
const arg = (name) =>
  process.argv
    .find((a) => a.startsWith(`--${name}`))
    ?.split("=")
    .at(1);
const isCheck = process.argv.includes("--check");
const saved = path.join(__dirname, "ui");
const temporary = isCheck
  ? fs.mkdtempSync(path.join(os.tmpdir(), "yovlo-pictures-"))
  : null;
const out = temporary
  ? path.join(temporary, "ui")
  : arg("out")
    ? path.resolve(arg("out"))
    : saved;
const width = Number(arg("width") ?? 380);
// As tall as the panel is in the pictures (art.html), or the usual 760 to review.
const height = Number(
  arg("height") ?? (process.argv.includes("--matrix") ? 760 : 652),
);
const SITE_PORT = 3355;
const SITE = `http://localhost:${SITE_PORT}`;
// The pictures' own clock, so a second run of the same panel gives the same
// files: a Wednesday morning, and the sample date on the Saturday after it.
const now = Date.parse("2027-01-13T10:00:00Z");
const nextSaturday = "2027-01-16T19:00:00.000Z";
const isMatrix = process.argv.includes("--matrix");
// `--axe` also runs the WCAG 2.2 AA axe scan on every shot and prints what fails.
const isAxe = process.argv.includes("--axe");
const failures = [];
// Where the part that art.html enlarges sits in each capture.
const boxes = {};
fs.mkdirSync(out, { recursive: true });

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

// People for the review matrix. The store pictures use `sample` below.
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
    thread("m3", "مايا", [["them", "نتلاقى السبت الساعة 7", 25 * h]], {
      date: {
        stage: "confirmed",
        at: now - 25 * h,
        when: nextSaturday,
        place: "مقهى",
      },
    }),
  ],
};

/** The words of a language, from the translations the product ships. */
const words = (locale, file = "extension") =>
  require(
    path.join(
      __dirname,
      `../../../../packages/i18n/src/translations/${locale}/${file}.json`,
    ),
  );
const { pictures, samples } = require("./pictures.json");

/** The chats in the pictures: the same made-up people as on the home page. */
const sample = (locale) => {
  const s = words(locale, "marketing").sample;
  const more = samples[locale];
  return [
    thread("p1", s.others.scam, [["them", more.scam, 3 * h]], {
      ago: 3 * h,
      flags: ["money", "link"],
    }),
    thread(
      "p2",
      s.name,
      [
        ["them", s.first, 5 * h],
        ["me", s.mine, 4 * h],
        ["them", s.last, 2 * h],
      ],
      { draft: { text: s.draft, at: now, options: [s.draft, s.option] } },
    ),
    thread("p3", s.others.pending, [["them", s.others.reply, 4 * h]], {
      ago: 4 * h,
      date: {
        stage: "proposed",
        at: now - 4 * h,
        // Not 19:00: that is when the date in the pictures is planned.
        when: "2027-01-16T13:00:00.000Z",
        place: s.place,
      },
    }),
    thread("p4", more.turn.name, [["them", more.turn.text, 6 * h]], {
      ago: 6 * h,
    }),
    thread("p5", more.waiting.name, [["me", more.waiting.text, 20 * h]], {
      ago: 20 * h,
    }),
  ];
};

/** Saved state for the pictures: Copilot, as after a fresh setup. */
const pictureState = (locale) => ({
  settings: {
    onboarded: true,
    adult: true,
    disclosureAccepted: 1,
    intent: "serious",
    locale,
    // A local AI that this script plays, so an invitation can be written.
    aiProvider: "ollama",
    ollamaUrl: `${SITE}/ai/${locale}`,
    ollamaModel: "sample",
  },
  conversations: sample(locale),
});

/** Saved state for the review matrix: Autopilot, a goal and a busy week. */
const reviewState = (locale) => ({
  settings: {
    onboarded: true,
    adult: true,
    riskAccepted: true,
    disclosureAccepted: 1,
    intent: "serious",
    actions: { swipe: "auto", chat: "auto", followUp: "auto", askOut: "ask" },
    locale,
  },
  automation: { paused: false },
  goal: {
    text: "",
    targetDates: 2,
    datesDone: 1,
    deadline: inDays(14).slice(0, 10),
    createdAt: now,
  },
  conversations: DATA[locale],
  activity: ACTIVITY,
});

const hideScrollbar = (page) =>
  page.addStyleTag({ content: "html{scrollbar-width:none}" });

const shoot = async (scheme, locale, shots, state = {}) => {
  const ext = path.join(root, "build/chrome-mv3-art");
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
      timezoneId: "UTC",
      args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
    },
  );
  // An open Tinder tab, without Tinder: an empty page at its address.
  await ctx.route("https://tinder.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<title>Sample</title>" }),
  );
  let [sw] = ctx.serviceWorkers();
  if (!sw) sw = await ctx.waitForEvent("serviceworker");
  const id = sw.url().split("/")[2];
  await sw.evaluate((data) => chrome.storage.local.set(data), {
    uiLocale: locale,
    ...state,
  });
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
  await (await ctx.newPage()).goto("https://tinder.com/app/recs");
  const page = await ctx.newPage();
  await page.clock.setFixedTime(now);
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
  await hideScrollbar(page);
  for (const [name, go, enlarge] of shots) {
    await go(page);
    await page.waitForTimeout(700);
    if (enlarge) boxes[name] = await enlarge(page, name);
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
    thread("m10", "ألكسندرا", [["them", "السبت 7 مساءً؟", 9 * h]], {
      ago: 9 * h,
      date: { stage: "confirmed", at: now - 9 * h, when: "السبت 7 مساءً" },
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
  const memory = { en: words("en").chat.memory, ar: words("ar").chat.memory };
  const setDay = { en: words("en").dates.setDay, ar: words("ar").dates.setDay };
  // Typed without accent or hamza: the search still finds the name.
  const find = { en: ["jose", "José"], ar: ["امل", "أمل"] };
  for (const scheme of ["light", "dark"])
    for (const locale of ["en", "ar"]) {
      const tag = `${locale}-${scheme}-${width}`;
      await shoot(
        scheme,
        locale,
        [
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
              await p
                .getByText(memory[locale], { exact: true })
                .first()
                .click();
            },
          ],
          [
            `notes-${tag}`,
            async (p) => {
              await p.locator("main button").first().click();
              await p.waitForTimeout(400);
              await p.getByText(sara[locale]).first().click();
              await p.waitForTimeout(400);
              await p
                .getByText(memory[locale], { exact: true })
                .first()
                .click();
            },
          ],
          [
            `chatback-${tag}`,
            async (p) => {
              await p
                .getByText(chatTab[locale], { exact: true })
                .first()
                .click();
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
        ],
        reviewState(locale),
      );
    }
  // First run, on empty storage: every onboarding step.
  for (const scheme of ["light", "dark"])
    for (const locale of ["en", "ar"]) {
      const tag = `${locale}-${scheme}-${width}`;
      await shoot(scheme, locale, [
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

/** Scrolls until `locator` is `gap` pixels under the top of the panel. */
const scrollTo = (locator, gap) =>
  locator.evaluate((node, space) => {
    window.scrollBy(0, node.getBoundingClientRect().top - space);
  }, gap);

/**
 * The part a picture enlarges: makes room for it and returns its place. A draft
 * is drawn again by art.html (`isDrawn`); anything else is saved as its own file.
 */
const enlarge =
  (find, { isDrawn = false, room = 30 } = {}) =>
  async (page, name) => {
    const parts = find(page);
    await parts.at(-1).evaluate(
      (node, extra) => {
        if (extra) node.style.minHeight = `${node.offsetHeight + extra}px`;
        else node.style.marginBlock = "14px";
      },
      isDrawn ? room : 0,
    );
    // The free drafts are not promised in a picture (STORE.md, Pictures).
    const promise = page.getByText(/20 (?:free|borradores|مسودة)/);
    for (const node of await promise.all()) {
      const box = await node.boundingBox();
      if (box && box.y < page.viewportSize().height && box.y + box.height > 0)
        throw new Error(`${name} shows the free drafts`);
    }
    const all = await Promise.all(parts.map((part) => part.boundingBox()));
    const top = Math.min(...all.map((b) => b.y));
    const { x, y, width: wide, height: tall } = all.at(-1);
    if (!isDrawn) {
      const [scene, locale] = name.split("-");
      await parts
        .at(-1)
        .screenshot({ path: path.join(out, `${scene}-pop-${locale}.png`) });
    }
    return {
      y: top,
      height: y + tall - top,
      width: wide,
      // From the side the panel is docked at.
      end: name.endsWith("-ar") ? x : width - x - wide,
    };
  };

/** Builds the panel with test values only, in its own folder: never a store zip. */
const build = () =>
  execFileSync("pnpm", ["exec", "wxt", "build", "-b", "chrome", "-m", "art"], {
    cwd: root,
    // pnpm is a .cmd file on Windows. No input reaches this command.
    shell: process.platform === "win32",
    stdio: ["ignore", "ignore", "inherit"],
    env: {
      ...process.env,
      NODE_ENV: "production",
      VITE_PRODUCT_NAME: "YOVLO",
      VITE_SITE_URL: SITE,
    },
  });

/**
 * The website and the local AI, for this run only: signed out, no plan, country
 * unknown (so no Autopilot), and one invitation as the AI's answer.
 */
const answer = (req, res) => {
  res.setHeader("access-control-allow-origin", req.headers.origin ?? "*");
  res.setHeader("access-control-allow-credentials", "true");
  res.setHeader(
    "access-control-allow-headers",
    req.headers["access-control-request-headers"] ?? "*",
  );
  res.setHeader("access-control-allow-methods", "*");
  res.setHeader("content-type", "application/json");
  const [, locale] = /^\/ai\/(\w+)\/api\/chat/.exec(req.url) ?? [];
  const body = locale
    ? { message: { content: words(locale, "marketing").sample.invite } }
    : req.url.startsWith("/api/yovlo/flags")
      ? { "yovlo-automation": true, "yovlo-photo-openers": true }
      : req.url.startsWith("/api/auth/get-session")
        ? null
        : { status: "ok" };
  res.end(JSON.stringify(body));
};

/** Both loopback addresses: the browser may try either for "localhost". */
const standIn = () =>
  Promise.all(
    ["127.0.0.1", "::1"].map(
      (host) =>
        new Promise((resolve, reject) => {
          const server = http.createServer(answer);
          server.once("error", reject);
          server.listen(SITE_PORT, host, () => resolve(server));
        }),
    ),
  );

const text = (p, value) => p.getByText(value, { exact: true }).first();

const main = async () => {
  if (isMatrix) return matrix();
  for (const locale of Object.keys(samples)) {
    const t = words(locale);
    const s = words(locale, "marketing").sample;
    const settings = async (p, tab) => {
      await p.reload();
      await hideScrollbar(p);
      await p.locator("header button").last().click();
      await p.getByRole("tab").nth(tab).click();
    };
    await shoot(
      "light",
      locale,
      [
        [
          `chats-${locale}`,
          (p) => p.locator("nav button").nth(1).click(),
          enlarge((p) => [text(p, t.flag.money).locator("xpath=ancestor::li")]),
        ],
        [
          `draft-${locale}`,
          (p) => text(p, s.name).click(),
          enlarge((p) => [text(p, t.chat.draftUnsent), p.locator("textarea")], {
            isDrawn: true,
            room: 8,
          }),
        ],
        [
          `plan-${locale}`,
          async (p) => {
            await p
              .getByRole("button", { name: new RegExp(`^${t.ask.date}`) })
              .click();
            await p.locator('input:not([type="search"])').fill(s.place);
            await p
              .getByRole("radiogroup", { name: t.plan.day })
              .getByRole("radio")
              .nth(3)
              .click();
            await p.getByRole("button", { name: t.plan.write }).click();
            await text(p, t.plan.invitationUnsent).waitFor();
            await scrollTo(text(p, t.plan.time), 12);
          },
          enlarge(
            (p) => [text(p, t.plan.invitationUnsent), p.locator("textarea")],
            { isDrawn: true },
          ),
        ],
        [
          `modes-${locale}`,
          async (p) => {
            await settings(p, 2);
            await scrollTo(text(p, t.settings.automation), 24);
          },
          enlarge((p) => [
            text(p, t.mode.copilotDesc).locator("xpath=ancestor::button"),
          ]),
        ],
        [
          `stored-${locale}`,
          async (p) => {
            await settings(p, 3);
            await scrollTo(text(p, t.settings.data.title), 40);
            // The cards after this one start under the bottom bar, whole.
            await p
              .locator("#usage-consent")
              .locator(
                "xpath=ancestor::div[contains(@class, 'rounded-2xl')][1]",
              )
              .evaluate((card) => {
                card.style.marginBottom = "120px";
              });
          },
          enlarge((p) => [
            text(p, t.settings.data.chats).locator("xpath=../.."),
          ]),
        ],
      ],
      pictureState(locale),
    );
  }
  fs.writeFileSync(
    path.join(out, "boxes.json"),
    `${JSON.stringify(boxes, null, 2)}\n`,
  );
  console.log("ok", fs.readdirSync(out));
};

/** Two runs of the same panel differ by one shade in a few pixels. */
const TOLERANCE = 2;
const isSame = async (a, b) => {
  if (!fs.existsSync(a) || !fs.existsSync(b)) return false;
  const sharp = createRequire(path.join(root, "../../package.json"))("sharp");
  const [one, two] = await Promise.all(
    [a, b].map((file) =>
      sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true }),
    ),
  );
  return (
    one.info.width === two.info.width &&
    one.info.height === two.info.height &&
    one.data.every((value, i) => Math.abs(value - two.data[i]) <= TOLERANCE)
  );
};

/** `--check`: names each saved picture that no longer shows the panel. */
const check = async () => {
  const repo = path.join(root, "../..");
  const drawn = path.join(temporary, "drawn");
  execFileSync(
    process.execPath,
    [path.join(__dirname, "render.cjs"), `--out=${drawn}`],
    { stdio: ["ignore", "ignore", "inherit"] },
  );
  const oldBoxes = require("./ui/boxes.json");
  const stale = [];
  for (const picture of pictures)
    for (const locale of Object.keys(samples)) {
      const { scene } = picture;
      const id = `${scene}-${locale}`;
      const captures = [`${id}.png`, `${scene}-pop-${locale}.png`].filter(
        (file) =>
          fs.existsSync(path.join(out, file)) ||
          fs.existsSync(path.join(saved, file)),
      );
      // The small tile shows no panel, only the draft's words.
      const isPanelSame =
        picture.layout === "tile" ||
        (JSON.stringify(boxes[id]) === JSON.stringify(oldBoxes[id]) &&
          (
            await Promise.all(
              captures.map((file) =>
                isSame(path.join(out, file), path.join(saved, file)),
              ),
            )
          ).every(Boolean));
      const file = picture.file.replace("{lang}", locale);
      const isDrawnSame = await isSame(
        path.join(drawn, file),
        path.join(repo, file),
      );
      if (!isPanelSame) stale.push(`${file}: the panel changed`);
      else if (!isDrawnSame) stale.push(`${file}: its words or art changed`);
    }
  fs.rmSync(temporary, { recursive: true, force: true });
  if (!stale.length) return console.log("ok, every picture is current");
  console.log(`Stale pictures, retake them:\n${stale.join("\n")}`);
  process.exitCode = 1;
};

void (async () => {
  if (!process.argv.includes("--no-build")) build();
  const servers = await standIn();
  try {
    await main();
  } finally {
    for (const server of servers) {
      server.close();
      server.closeAllConnections();
    }
  }
  if (isCheck) await check();
  report();
})();
