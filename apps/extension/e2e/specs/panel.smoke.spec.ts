import { expect } from "@playwright/test";

import ar from "../../../../packages/i18n/src/translations/ar/extension.json" with { type: "json" };
import en from "../../../../packages/i18n/src/translations/en/extension.json" with { type: "json" };
import es from "../../../../packages/i18n/src/translations/es/extension.json" with { type: "json" };
import { test } from "../fixtures/extension";
import {
  brandTheme,
  expectNoA11yViolations,
  expectTheme,
  watchErrors,
} from "../helpers/a11y";

import type { Page } from "@playwright/test";

const DAY = 86_400_000;
const now = Date.now();

/** A small, realistic panel state: a new match, a chat with a draft, a date. */
const seed = {
  settings: { onboarded: true, disclosureAccepted: 1 },
  conversations: [
    {
      matchId: "m-new",
      name: "Noa",
      messages: [],
      updatedAt: now - DAY,
    },
    {
      matchId: "m-chat",
      name: "Lea",
      messages: [
        { role: "them", content: "Hey! How was your weekend?" },
        { role: "me", content: "Great, went hiking. Yours?" },
        { role: "them", content: "Lazy one, lots of coffee :)" },
      ],
      updatedAt: now - 60_000,
      draft: {
        text: "Coffee sounds perfect, any favorite spot?",
        at: now,
        options: [
          "Coffee sounds perfect, any favorite spot?",
          "How about Saturday?",
        ],
      },
    },
    {
      matchId: "m-date",
      name: "Mia",
      messages: [{ role: "them", content: "Saturday works!" }],
      updatedAt: now - 2 * 60_000,
      date: {
        stage: "proposed",
        at: now,
        when: new Date(now + 2 * DAY).toISOString(),
        place: "Café Sol",
      },
    },
  ],
  activity: [
    { kind: "like", name: "Noa", at: now - DAY },
    { kind: "sent", name: "Lea", at: now - 2 * DAY, via: "panel" },
  ],
};

/** Labels the test clicks, per panel language. */
const LOCALES = {
  en: {
    tabs: ["Matches", "Chats", "Dates", "Insights"],
    settings: "Settings",
    settingsTabs: ["Goal", "Me", "Control", "App"],
    askOut: "Ask out",
    when: "When",
    sent: "Messages sent",
    dateWithMia: "Date with Mia",
    undo: "Restore previous reply",
    suggested: "Suggested reply",
    openTinder: "Open Tinder",
    help: "Help & report a bug",
  },
  ar: {
    tabs: ["المطابقات", "المحادثات", "المواعيد", "النتائج"],
    settings: "الإعدادات",
    settingsTabs: ["الهدف", "أنا", "التحكم", "التطبيق"],
    askOut: "اطلب موعد",
    when: "متى",
    sent: "رسائل مرسلة",
    dateWithMia: "موعد مع Mia",
    undo: "استرجاع النص السابق",
    suggested: "رد مقترح",
    openTinder: "افتح تيندر",
    help: "المساعدة والإبلاغ عن خطأ",
  },
  es: {
    tabs: ["Matches", "Chats", "Citas", "Resultados"],
    settings: "Ajustes",
    settingsTabs: ["Meta", "Yo", "Control", "App"],
    askOut: "Invitar a salir",
    when: "Cuándo",
    sent: "Mensajes enviados",
    dateWithMia: "Cita con Mia",
    undo: "Recuperar respuesta anterior",
    suggested: "Respuesta sugerida",
    openTinder: "Abrir Tinder",
    help: "Ayuda e informar de un error",
  },
} as const;

/**
 * The screen rendered: no error boundary, no console error so far, and no
 * WCAG 2.2 AA violation axe can find (CONSTRAINTS.md: 0 axe violations).
 */
const expectHealthy = async (page: Page, errors: string[], screen: string) => {
  await expect(
    page.getByText(/Something went wrong|حدث خطأ|Algo salió mal/),
  ).toHaveCount(0);
  await expectNoA11yViolations(page, screen);
  // After the scan, so errors raised while it ran are caught too.
  expect(errors).toEqual([]);
};

for (const [locale, l] of Object.entries(LOCALES))
  for (const mode of ["light", "dark"] as const)
    test(`every panel screen opens with seeded data (${locale}, ${mode})`, async ({
      context,
      extensionId,
    }) => {
      test.slow(); // an axe scan per screen
      const page = await context.newPage();
      const errors = watchErrors(page);
      // Side-panel size, as users see it (and as the store captures use).
      await page.setViewportSize({ width: 380, height: 760 });
      await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
      // The shipped theme, set explicitly: a checked-in default may differ.
      await page.evaluate((data) => chrome.storage.local.set(data), {
        ...seed,
        uiLocale: locale,
        settings: { ...seed.settings, locale },
        theme: brandTheme(mode),
      });
      await page.reload();
      await expectTheme(page, mode);
      // Arabic lays the panel out right to left.
      await expect(page.locator("[dir]").first()).toHaveAttribute(
        "dir",
        locale === "ar" ? "rtl" : "ltr",
      );

      // Today is the first screen: its status card (no Tinder tab here).
      await expect(
        page.getByRole("button", { name: l.openTinder }).first(),
      ).toBeVisible();
      await expectHealthy(page, errors, "today");
      // A primary button while hovered (its hover color must pass too): the
      // status card's. At peak hours the Boost tip adds a second one below.
      await page.getByRole("button", { name: l.openTinder }).first().hover();
      await expectNoA11yViolations(page, "today (hover)");

      const tab = (name: string) =>
        page.getByRole("button", { name, exact: true }).click();
      const [matches, chats, dates, insights] = l.tabs;

      const primary = page.getByRole("navigation").getByRole("button");
      await expect(primary).toHaveCount(3);
      await expect(primary.first()).toHaveAttribute("aria-current", "page");
      await tab(matches);
      await expect(page.getByText("Noa").first()).toBeVisible();
      await expectHealthy(page, errors, "matches");

      await tab(chats);
      await expect(page.getByText("Lea").first()).toBeVisible();
      const search = page.getByRole("searchbox");
      await search.fill("Lea");
      await expect(page.getByText("Lea").first()).toBeVisible();
      await search.press("Escape");
      await expect(search).toHaveValue("");
      await expectHealthy(page, errors, "chats");

      // A chat: the thread and YOVLO's draft.
      await page.getByText("Lea").first().click();
      await expect(page.getByText("Lazy one, lots of coffee :)")).toBeVisible();
      const draft = page.getByRole("textbox", { name: l.suggested });
      await expect(draft).toBeVisible();
      await expect(draft).toHaveValue(
        "Coffee sounds perfect, any favorite spot?",
      );
      await draft.fill("My unfinished reply");
      await page.getByRole("button", { name: "How about Saturday?" }).click();
      await expect(draft).toHaveValue("How about Saturday?");
      await page.getByRole("button", { name: l.undo }).click();
      await expect(draft).toHaveValue("My unfinished reply");
      await expectHealthy(page, errors, "chat");

      // Plan a date, from the chat's Ask out.
      await page
        .getByRole("button", { name: new RegExp(`^${l.askOut}`) })
        .click();
      await expect(
        page.getByText(l.when, { exact: true }).first(),
      ).toBeVisible();
      await expectHealthy(page, errors, "plan");

      await tab(dates);
      await expect(page.getByText(l.dateWithMia)).toBeVisible();
      await expectHealthy(page, errors, "dates");

      await primary.first().click();
      await tab(insights);
      // The seeded activity shows up: exactly one send in the last 7 days.
      await expect(page.getByText(l.sent).locator("..")).toHaveText(
        new RegExp(String.raw`^\s*1\s*${l.sent}\s*$`),
      );
      await expectHealthy(page, errors, "insights");

      // Settings: every tab, each scanned once it's open.
      await page.getByRole("button", { name: l.settings }).click();
      for (const name of l.settingsTabs) {
        const settingsTab = page.getByRole("tab", { name });
        await settingsTab.click();
        await expect(settingsTab).toHaveAttribute("aria-selected", "true");
        await expectHealthy(page, errors, `settings/${name}`);
      }

      // Help: the web contact page, told the version and language only.
      const help = page.getByRole("link", { name: l.help });
      await expect(help).toHaveAttribute("target", "_blank");
      const href = new URL((await help.getAttribute("href")) ?? "");
      expect(href.pathname).toMatch(/\/contact$/);
      expect([...href.searchParams.keys()].sort()).toEqual([
        "locale",
        "source",
        "version",
      ]);
      expect(href.searchParams.get("locale")).toBe(locale);

      await page.close();
    });

test("checking an uncertain delivery unlocks Send without resending", async ({
  context,
  extensionId,
}) => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  const outbox = {
    matchId: "m-chat",
    text: "Coffee?",
    at: Date.now() - 660_000,
    tried: true,
  };
  await page.evaluate((data) => chrome.storage.local.set(data), {
    ...seed,
    uiLocale: "en",
    settings: { ...seed.settings, locale: "en" },
    outbox,
  });
  await page.reload();
  const check = page.getByRole("button", { name: "I checked the chat" });
  await expect(check).toBeVisible();
  await page.getByRole("button", { name: "Chats", exact: true }).click();
  await page.getByRole("searchbox").fill("Lea");
  await page.getByText("Lea", { exact: true }).last().click();
  const send = page.getByRole("button", { name: "Send", exact: true });
  await expect(send).toBeDisabled();
  await page
    .getByRole("textbox", { name: "Suggested reply" })
    .press("Control+Enter");
  const read = () =>
    page.evaluate(
      async () => (await chrome.storage.local.get("outbox")).outbox,
    );
  expect(await read()).toEqual(outbox);
  await check.click();
  await expect(send).toBeEnabled();
  expect((await read()) ?? null).toBeNull();
});

test("an option that went out is not sent twice from a reopened panel", async ({
  context,
  extensionId,
}) => {
  const url = `chrome-extension://${extensionId}/sidepanel.html`;
  const open = async () => {
    const panel = await context.newPage();
    await panel.goto(url);
    return panel;
  };
  let page = await open();
  const text = "How about Saturday?";
  const messages = seed.conversations.find(
    (c) => c.matchId === "m-chat",
  )?.messages;
  await page.evaluate((data) => chrome.storage.local.set(data), {
    ...seed,
    uiLocale: "en",
    settings: { ...seed.settings, locale: "en" },
    conversations: [
      {
        matchId: "m-chat",
        name: "Lea",
        messages,
        updatedAt: Date.now(),
        draft: {
          text: "Coffee?",
          at: Date.now() - 1_000,
          options: ["Coffee?", text],
        },
      },
    ],
  });
  await page.reload();
  await page.getByRole("button", { name: "Chats", exact: true }).click();
  await page.locator('[data-match="m-chat"]').click();
  await page.getByRole("button", { name: text }).click();
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.locator("#state-m-chat")).toHaveText(/Sending/);
  // Tinder takes it, but YOVLO never reads the chat again.
  await page.evaluate(async () => {
    const { outbox, sends } = await chrome.storage.local.get<{
      outbox: { at: number };
      sends: Record<string, object[]>;
    }>(["outbox", "sends"]);
    const at = Date.now() - 11 * 60_000;
    await chrome.storage.local.set({
      outbox: null,
      activity: [
        { kind: "sent", name: "Lea", matchId: "m-chat", via: "panel", at },
      ],
      sends: {
        "m-chat": sends["m-chat"]?.map((r) => ({
          ...r,
          at: outbox.at - 12 * 60_000,
          tried: true,
        })),
      },
    });
  });
  await page.close();

  page = await open();
  // Something to check on Today, in plain style, and no number on the icon.
  const row = page.getByRole("button", { name: /Lea.*It may have sent/ });
  await expect(row).toBeVisible();
  const [worker] = context.serviceWorkers();
  await expect
    .poll(() => worker?.evaluate(() => chrome.action.getBadgeText({})))
    .toBe("");
  await expectNoA11yViolations(page, "a message to check on Today");
  await row.click();
  const box = page.getByRole("textbox", { name: "Suggested reply" });
  const send = page.getByRole("button", { name: "Send", exact: true });
  await expect(box).toHaveValue(text);
  await expect(send).toBeDisabled();
  await page.getByRole("button", { name: "I checked the chat" }).click();
  await expect(box).toHaveValue(text);
  await expect(send).toBeEnabled();
});

const DRAFT = "Coffee sounds perfect, any favorite spot?";
const INVITE = "You had me at coffee. Café Sol on Saturday, around 7?";
const evening = (days: number) => {
  const d = new Date(now + days * DAY);
  d.setHours(19, 0, 0, 0);
  return d.toISOString();
};
const [noa = {}, chat = {}, date = {}] = seed.conversations;
const lea = { ...chat, draft: { text: DRAFT, at: now } };
const mia = {
  ...date,
  date: { stage: "proposed", at: now, when: evening(2), place: "Café Sol" },
};
const sara = {
  matchId: "m-sara",
  name: "Sara",
  messages: [{ role: "them", content: "See you there!" }],
  updatedAt: now - 3 * 60_000,
  date: { stage: "confirmed", at: now, when: evening(5), place: "Museum café" },
};
const tom = {
  matchId: "m-tom",
  name: "Tom",
  messages: [{ role: "them", content: "yes" }],
  updatedAt: now - 4 * 60_000,
  // They agreed, but no day YOVLO can read yet.
  date: { stage: "confirmed", at: now, when: "Sat 7 pm" },
};
const jess = {
  matchId: "m-scam",
  name: "Jess",
  messages: [
    {
      role: "them",
      content: "Add me on WhatsApp +1 555 010 2030, I trade crypto",
    },
  ],
  updatedAt: now - 5 * 60_000,
};
const people = [noa, lea, mia, jess];

/** Words or values of everything painted in a theme color, top to bottom. */
const paintedIn = (page: Page, token: string) =>
  page.evaluate((name) => {
    const probe = document.body.appendChild(document.createElement("i"));
    probe.style.background = `var(--${name})`;
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return [...document.querySelectorAll<HTMLElement>("body *")]
      .filter((el) => getComputedStyle(el).backgroundColor === color)
      .map((el) =>
        el instanceof HTMLTextAreaElement ? el.value : el.innerText.trim(),
      );
  }, token);

/** Controls that are whole on the screen, above the tabs. */
const wholeControls = (page: Page) =>
  page.evaluate(() => {
    const floor = document.querySelector("nav")!.getBoundingClientRect().top;
    return [
      ...document.querySelectorAll("button, a[href], textarea, input"),
    ].filter((el) => {
      const box = el.getBoundingClientRect();
      return (
        !el.closest("nav") &&
        box.width > 0 &&
        box.top >= 0 &&
        box.bottom <= floor
      );
    }).length;
  });

// Peach is for what is yours and not final (docs/BRAND.md, "The peach rule").
for (const [locale, l] of Object.entries({ en, ar, es }))
  for (const mode of ["light", "dark"] as const)
    test(`peach marks only what is not final (${locale}, ${mode})`, async ({
      context,
      extensionId,
    }) => {
      test.slow(); // an axe scan per screen
      const page = await context.newPage();
      const errors = watchErrors(page);
      await page.setViewportSize({ width: 380, height: 760 });
      await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
      const open = async (conversations: object[], outbox?: object) => {
        await page.evaluate((data) => chrome.storage.local.set(data), {
          ...seed,
          conversations,
          outbox: outbox ?? null,
          uiLocale: locale,
          settings: { ...seed.settings, locale },
          theme: brandTheme(mode),
        });
        await page.reload();
        await expectTheme(page, mode);
      };
      const tab = (name: string) =>
        page.getByRole("button", { name, exact: true }).click();
      /**
       * What is peach, what is green, and that no control that was whole on
       * this screen before the plan box and labels came (#351) is pushed out.
       */
      const expectScreen = async (
        name: string,
        peach: (string | RegExp)[],
        green: (string | RegExp)[],
        controls: number,
      ) => {
        for (const [token, texts] of [
          ["draft", peach],
          ["success", green],
        ] as const) {
          await expect
            .poll(async () => (await paintedIn(page, token)).length)
            .toBe(texts.length);
          const painted = await paintedIn(page, token);
          for (const [i, text] of texts.entries())
            expect(painted[i], `${name}: ${token}`).toMatch(text);
        }
        expect(await wholeControls(page), name).toBeGreaterThanOrEqual(
          controls,
        );
        await expectHealthy(page, errors, name);
      };

      await open(people);
      await expect(page.getByText(l.plan.unconfirmed)).toBeVisible();
      await expectScreen(
        "today",
        [l.plan.unconfirmed, DRAFT],
        [],
        locale === "en" ? 6 : 8,
      );
      // No strip at the edge: nothing kept free for a scrollbar, and the page
      // color behind everything. (Headless Chrome hides the scrollbar itself.)
      expect(
        await page.evaluate(() => {
          const probe = document.body.appendChild(document.createElement("i"));
          probe.style.background = "var(--background)";
          const page = getComputedStyle(probe).backgroundColor;
          probe.remove();
          const root = getComputedStyle(document.documentElement);
          return [root.scrollbarGutter, root.backgroundColor === page];
        }),
      ).toEqual(["auto", true]);

      // Two dates to confirm and a reply: Matches and Insights stay in view.
      const zoe = { ...mia, matchId: "m-zoe", name: "Zoe" };
      await open([lea, mia, zoe]);
      await expect(page.getByText(l.date.proposed)).toBeVisible();
      const floor = (await page.getByRole("navigation").boundingBox())?.y ?? 0;
      for (const name of [l.tab.matches, l.tab.insights]) {
        const button = await page
          .getByRole("button", { name, exact: true })
          .boundingBox();
        expect((button?.y ?? 0) + (button?.height ?? 0)).toBeLessThanOrEqual(
          floor,
        );
      }

      await open([...people, sara, tom]);
      await tab(l.tab.chats);
      await expectScreen(
        "chats",
        [l.chat.ready, l.date.proposed, l.date.agreed],
        [l.date.confirmed],
        11,
      );

      await page.getByText("Lea", { exact: true }).click();
      await expect(
        page.getByRole("heading", { name: l.chat.draftUnsent }),
      ).toBeVisible();
      await expectScreen("chat", [DRAFT], [], 10);

      await open([...people, sara]);
      await tab(l.tab.dates);
      await expectScreen("dates", [l.date.proposed], ["Museum café"], 9);

      await open([noa, lea, jess], {
        id: "p1",
        matchId: "m-chat",
        text: INVITE,
        at: Date.now(),
        failed: true,
        tried: true,
        plan: { when: evening(2), place: "Café Sol" },
      });
      await tab(l.tab.chats);
      await page.getByText("Lea", { exact: true }).click();
      await page.getByRole("button", { name: l.plan.edit }).click();
      await expect(page.getByLabel(l.plan.invitationUnsent)).toHaveValue(
        INVITE,
      );
      await page.evaluate(() => window.scrollTo(0, 9e9));
      await expectScreen("plan", ["Café Sol", INVITE], [], 14);
      await page.close();
    });

for (const [locale, l] of Object.entries({ en, ar, es }))
  test(`marks survive a narrow panel and forced colors (${locale})`, async ({
    context,
    extensionId,
  }) => {
    const page = await context.newPage();
    const errors = watchErrors(page);
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
    await page.evaluate((data) => chrome.storage.local.set(data), {
      ...seed,
      conversations: [
        { ...tom, draft: { text: DRAFT, at: now } },
        { ...mia, draft: { text: DRAFT, at: now } },
        sara,
        lea,
      ],
      uiLocale: locale,
      settings: { ...seed.settings, locale },
      theme: brandTheme("light"),
    });
    await page.reload();
    await expectTheme(page, "light");

    // 320 px: a date's label is whole, also beside "Ready".
    await page.getByRole("button", { name: l.tab.chats, exact: true }).click();
    for (const [id, label] of [
      ["m-tom", l.date.agreed],
      ["m-date", l.date.proposed],
      ["m-sara", l.date.confirmed],
    ] as const) {
      const row = page.locator(`[data-match="${id}"]`);
      const cut = await row.getByText(label, { exact: true }).evaluate((el) => {
        const box = el.getBoundingClientRect();
        for (let at = el.parentElement; at; at = at.parentElement) {
          const edge = at.getBoundingClientRect();
          if (
            getComputedStyle(at).overflowX !== "visible" &&
            (box.left < edge.left - 0.5 || box.right > edge.right + 0.5)
          )
            return true;
        }
        return el.scrollWidth > el.clientWidth;
      });
      expect(cut, `${label} is cut off`).toBe(false);
    }
    await expectHealthy(page, errors, "chats at 320 px");

    // Forced colors drop every fill: the pick must show without one.
    await page.emulateMedia({ forcedColors: "active" });
    await page.locator('[data-match="m-chat"]').click();
    const { askOut } = LOCALES[locale as keyof typeof LOCALES];
    await page.getByRole("button", { name: new RegExp(`^${askOut}`) }).click();
    const groups = page.getByRole("radiogroup");
    await expect(groups).toHaveCount(3);
    for (const group of await groups.all()) {
      const looks = await group.getByRole("radio").evaluateAll((radios) =>
        radios.map((el) => ({
          on: el.getAttribute("aria-checked") === "true",
          border: Number.parseFloat(getComputedStyle(el).borderTopWidth),
        })),
      );
      const picked = looks.find((x) => x.on)?.border ?? 0;
      for (const other of looks.filter((x) => !x.on))
        expect(picked).toBeGreaterThan(other.border);
    }
    await page.close();
  });

/**
 * Nobody can write a draft (#355). The account and the plan are answered here,
 * and nothing answers on this computer.
 */
const NO_AI = {
  connect: { plan: { plan: "free", cloudAi: false }, consent: null },
  signIn: { plan: null, consent: null },
  freeOff: {
    plan: { plan: "free", cloudAi: false, freeDrafts: 20 },
    consent: null,
  },
  freeUsed: {
    plan: { plan: "free", cloudAi: false, freeDrafts: 0, plusOnSale: true },
    consent: null,
  },
  cloudOff: { plan: { plan: "premium", cloudAi: true }, consent: null },
  // Cloud was never on: the plan still ended.
  planEnded: {
    plan: { plan: "free", cloudAi: false, hasEndedPlan: true },
    consent: null,
  },
  paymentDue: {
    plan: { plan: "free", cloudAi: false, hasOpenSubscription: true },
    consent: "user-1",
  },
} as const;

for (const [locale, l] of Object.entries({ en, es, ar }))
  for (const [state, { plan, consent }] of Object.entries(NO_AI))
    test(`without an AI the next step is right there (${state}, ${locale})`, async ({
      context,
      extensionId,
    }, testInfo) => {
      test.slow(); // four screens, each with an axe scan
      const drafts: string[] = [];
      await context.route("**/api/auth/get-session", (route) =>
        route.fulfill({
          json: plan && {
            user: { id: "user-1", name: "Sam", email: "sam@example.com" },
            session: { id: "s-1", userId: "user-1" },
          },
        }),
      );
      await context.route("**/api/yovlo/cloud", (route) =>
        route.fulfill({
          json: {
            plusOnSale: false,
            hasOpenSubscription: false,
            ...plan,
            ...(state === "freeOff" && { freeDrafts: 20 - drafts.length }),
          },
        }),
      );
      await context.route("**/api/yovlo/draft", (route) => {
        drafts.push(route.request().postData() ?? "");
        const text = "Which café is the best?";
        return route.fulfill({
          json:
            state === "freeOff"
              ? { text, freeDrafts: 20 - drafts.length }
              : { text },
        });
      });
      await context.route("http://localhost:11434/**", (route) =>
        route.abort("connectionrefused"),
      );

      const page = await context.newPage();
      await page.addInitScript(() =>
        Object.defineProperty(globalThis, "LanguageModel", {
          value: undefined,
        }),
      );
      const mode =
        state === "planEnded" || state === "freeUsed" ? "dark" : "light";
      const errors = watchErrors(page);
      await page.setViewportSize({ width: 380, height: 760 });
      await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
      // Lea's turn: no draft yet.
      const quiet: object[] = [noa, { ...chat, draft: null }, mia];
      const open = async (settings: Record<string, string> = {}) => {
        await page.evaluate((data) => chrome.storage.local.set(data), {
          ...seed,
          conversations: quiet,
          uiLocale: locale,
          settings: { ...seed.settings, locale, ...settings },
          theme: brandTheme(mode),
          cloudConsent: consent,
        });
        await page.reload();
        await expectTheme(page, mode);
        await expect(page.getByText(l.today.nextMove)).toBeVisible();
      };
      const openChat = async () => {
        await page
          .getByRole("button", { name: l.tab.chats, exact: true })
          .click();
        await page.locator('[data-match="m-chat"]').click();
      };
      const write = page.getByRole("button", {
        name: l.chat.write,
        exact: true,
      });
      const askOut = page.getByRole("button", {
        name: new RegExp(`^${l.ask.date}`),
      });
      const says = {
        connect: l.ai.pick,
        signIn: l.ai.pick,
        freeOff: l.ai.cloudOff,
        freeUsed: l.ai.freeUsed,
        cloudOff: l.ai.cloudOff,
        planEnded: l.ai.planEnded,
        paymentDue: l.ai.paymentDue,
      }[state as keyof typeof NO_AI];
      const connect = page.getByRole("button", { name: l.ai.connect });
      const cloud = page.getByRole("switch", {
        name: new RegExp(l.settings.useCloud),
      });
      const manage = page.getByRole("link", { name: l.account.manage });
      const step = {
        connect,
        signIn: connect,
        freeOff: cloud,
        freeUsed: connect,
        cloudOff: cloud,
        planEnded: connect,
        paymentDue: manage,
      }[state as keyof typeof NO_AI];
      const isOff = state === "cloudOff" || state === "freeOff";
      const opensHere = isOff || state === "paymentDue";
      const link = {
        signIn: { name: l.ai.signIn, href: /\/auth\/login$/ },
        freeUsed: { name: l.account.upgrade, href: /\/pricing$/ },
      }[state];
      const floor = async () =>
        (await page.getByRole("navigation").boundingBox())?.y ?? 0;
      /** The words and the button, whole and above the tabs. */
      const expectStep = async (name: string) => {
        await expect(page.getByText(says).first()).toBeVisible();
        const box = await step.boundingBox();
        expect(box, name).not.toBeNull();
        expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(
          await floor(),
        );
        await expect(page.getByText(l.ai.err.offline)).toHaveCount(0);
        if (isOff) await expect(cloud).not.toBeChecked();
        if (link)
          await expect(
            page.getByRole("link", { name: link.name }).first(),
          ).toHaveAttribute("href", link.href);
        await page.screenshot({
          animations: "disabled",
          path: testInfo.outputPath(`${name}-${state}-${locale}.png`),
        });
        await expectHealthy(page, errors, `${name} (${state})`);
      };

      // With an AI set up: what is in view, to compare with.
      await open({ ollamaModel: "llama3" });
      const today = await wholeControls(page);
      await openChat();
      await expect(write).toBeVisible();
      const inChat = await wholeControls(page);

      await open();
      await expect
        .poll(() => wholeControls(page), "today")
        .toBeGreaterThanOrEqual(today);
      await openChat();
      // Auto still tries an Ollama nobody tested, so Write stays too.
      await expect(step).toBeVisible();
      await expect(write).toBeEnabled();
      await expect
        .poll(() => wholeControls(page), "chat")
        .toBeGreaterThan(inChat);
      await expectStep("chat");
      // A try that finds nothing ends in the same step, said out loud.
      await write.click();
      await expect(page.getByRole("alert").getByText(says)).toBeVisible();
      await expectStep("chat-failed");
      await expect(write).toBeEnabled();

      // Asking for their number fails the same way, and Today then says it.
      await page.getByRole("button", { name: l.ask.number }).click();
      await expect(page.getByRole("alert").getByText(says)).toHaveCount(2);
      await page.getByRole("navigation").getByRole("button").first().click();
      const banner = page.getByRole("button", {
        name: state === "connect" || state === "signIn" ? l.ai.banner : says,
      });
      await expect(banner).toBeInViewport();
      await expectHealthy(page, errors, `today (${state})`);
      await page.screenshot({
        animations: "disabled",
        path: testInfo.outputPath(`today-${state}-${locale}.png`),
      });
      await banner.click();
      if (isOff) await expect(cloud).not.toBeChecked();
      if (opensHere) await expect(step).toBeInViewport();
      else if (state === "freeUsed")
        // On sale, the offer comes before the AI list.
        await expect(
          page.getByRole("link", { name: l.account.upgrade }),
        ).toBeInViewport();
      else
        await expect(
          page.getByRole("button", { name: l.ai.add }),
        ).toBeInViewport();
      await page.getByRole("navigation").getByRole("button").first().click();

      await openChat();
      await askOut.click();
      await page.getByRole("button", { name: l.plan.write }).click();
      await expectStep("plan");
      expect(drafts).toEqual([]);
      expect(
        await page.evaluate(
          async () =>
            (await chrome.storage.local.get("cloudConsent")).cloudConsent,
        ),
      ).toBe(consent);

      if (isOff) {
        // Only this tap turns it on; then the same button writes.
        await cloud.click();
        await expect(cloud).toHaveCount(0);
        await page.getByRole("button", { name: l.plan.write }).click();
        await expect(page.getByLabel(l.plan.invitationUnsent)).toHaveValue(
          "Which café is the best?",
        );
        expect(drafts.length).toBeGreaterThan(0);
        if (state === "freeOff") {
          // One tap, one draft; and the count follows, here and in Settings.
          expect(drafts).toHaveLength(1);
          const forms = { en: "other", es: "other", ar: "many" } as const;
          const form = forms[locale as keyof typeof forms];
          const left = l.ai[`freeLeft_${form}`].replace("{{count}}", "19");
          const show = async (name: string) => {
            for (const look of ["light", "dark"] as const) {
              await page.evaluate((data) => chrome.storage.local.set(data), {
                theme: brandTheme(look),
              });
              await expectTheme(page, look);
              await expect(page.getByText(left).first()).toBeVisible();
              await expectHealthy(page, errors, `${name} (${look})`);
              await page.screenshot({
                animations: "disabled",
                path: testInfo.outputPath(`${name}-${look}-${locale}.png`),
              });
            }
          };
          await show("left-plan");
          await page.reload();
          await openChat();
          await expect(write).toBeVisible();
          await show("left-chat");
          await page.reload();
          await page
            .getByRole("button", {
              name: LOCALES[locale as keyof typeof LOCALES].settings,
            })
            .click();
          await page.getByRole("tab", { name: l.settings.tab.app }).click();
          await expect(page.getByText(l.ai.byHand)).toBeVisible();
          await show("left-account");
        }
      } else if (state === "paymentDue") {
        await expect(manage).toHaveAttribute(
          "href",
          /\/dashboard\/settings\/billing$/,
        );
      } else {
        await connect.click();
        await expect(
          page.getByRole("tab", { name: l.settings.tab.app }),
        ).toHaveAttribute("aria-selected", "true");
        const add = page.getByRole("button", { name: l.ai.add });
        if (state === "freeUsed") await expect(add).toBeVisible();
        else await expect(add).toBeInViewport();
      }
      await page.close();
    });

test("a refusal by YOVLO Cloud is said as such, and Cloud is tried again", async ({
  context,
  extensionId,
}) => {
  const l = en;
  await context.route("**/api/auth/get-session", (route) =>
    route.fulfill({
      json: {
        user: { id: "user-1", name: "Sam", email: "sam@example.com" },
        session: { id: "s-1", userId: "user-1" },
      },
    }),
  );
  await context.route("**/api/yovlo/cloud", (route) =>
    route.fulfill({
      json: { plan: "premium", cloudAi: true, plusOnSale: false },
    }),
  );
  let refuse = true;
  await context.route("**/api/yovlo/draft", (route) =>
    refuse
      ? route.fulfill({ status: 403, json: { code: "common:error.general" } })
      : route.fulfill({ json: { text: "Which café is the best?" } }),
  );
  await context.route("http://localhost:11434/**", (route) =>
    route.abort("connectionrefused"),
  );
  const page = await context.newPage();
  await page.addInitScript(() =>
    Object.defineProperty(globalThis, "LanguageModel", { value: undefined }),
  );
  await page.setViewportSize({ width: 380, height: 760 });
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  const people: object[] = [noa, { ...chat, draft: null }, mia];
  await page.evaluate((data) => chrome.storage.local.set(data), {
    ...seed,
    conversations: people,
    uiLocale: "en",
    cloudConsent: "user-1",
  });
  await page.reload();
  const eligible = () =>
    page.evaluate(
      async () => (await chrome.storage.local.get("cloudAi")).cloudAi,
    );
  await expect.poll(eligible).toBe(true);
  await page.getByRole("button", { name: l.tab.chats, exact: true }).click();
  await page.locator('[data-match="m-chat"]').click();
  const write = page.getByRole("button", { name: l.chat.write, exact: true });
  await write.click();
  await expect(page.getByText(l.ai.err.plan)).toBeVisible();
  await expect(page.getByText(l.ai.err.setup)).toHaveCount(0);

  // The plan is still there: the next try asks Cloud again.
  await expect.poll(eligible).toBe(true);
  refuse = false;
  await write.click();
  await expect(page.getByText("Which café is the best?").first()).toBeVisible();
  await page.close();
});

test("an Ollama nobody tested can write, and that clears the notice", async ({
  context,
  extensionId,
}) => {
  const l = en;
  await context.route("**/api/auth/get-session", (route) =>
    route.fulfill({ json: null }),
  );
  await context.route("http://localhost:11434/**", (route) =>
    route.fulfill({
      json: route.request().url().endsWith("/api/tags")
        ? { models: [{ name: "llama3.2:latest" }] }
        : { message: { content: "Which café is the best?" } },
    }),
  );
  const page = await context.newPage();
  await page.addInitScript(() =>
    Object.defineProperty(globalThis, "LanguageModel", { value: undefined }),
  );
  await page.setViewportSize({ width: 380, height: 760 });
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  const people: object[] = [noa, { ...chat, draft: null }, mia];
  await page.evaluate((data) => chrome.storage.local.set(data), {
    ...seed,
    conversations: people,
    uiLocale: "en",
    // An earlier try, before Ollama was started.
    aiOk: false,
  });
  await page.reload();
  const banner = page.getByRole("button", { name: l.ai.banner });
  await expect(banner).toBeVisible();

  await page.getByRole("button", { name: l.tab.chats, exact: true }).click();
  await page.locator('[data-match="m-chat"]').click();
  const connect = page.getByRole("button", { name: l.ai.connect });
  await expect(connect).toBeVisible();
  await page.getByRole("button", { name: l.chat.write, exact: true }).click();
  await expect(page.getByLabel(l.chat.suggested)).toHaveValue(
    "Which café is the best?",
  );
  // Also with the box empty again: it is known to work now.
  await page.getByLabel(l.chat.suggested).fill("");
  await expect(connect).toHaveCount(0);

  await page.getByRole("navigation").getByRole("button").first().click();
  await expect(page.getByText(l.today.nextMove)).toBeVisible();
  await expect(banner).toHaveCount(0);
  await page.close();
});
