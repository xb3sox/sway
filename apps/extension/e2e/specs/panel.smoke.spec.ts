import { expect } from "@playwright/test";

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
    settingsTabs: ["Goal", "Me", "Safety", "App"],
    askOut: "Ask out",
    when: "When",
    sent: "Messages sent",
    dateWithMia: "Date with Mia",
    options: "other options",
    undo: "Restore previous reply",
    suggested: "Suggested reply",
    openTinder: "Open Tinder",
    help: "Help & report a bug",
  },
  ar: {
    tabs: ["المطابقات", "المحادثات", "المواعيد", "النتائج"],
    settings: "الإعدادات",
    settingsTabs: ["الهدف", "أنا", "الأمان", "التطبيق"],
    askOut: "اطلب موعد",
    when: "متى",
    sent: "رسائل مرسلة",
    dateWithMia: "موعد مع Mia",
    options: "خياران آخران",
    undo: "استرجاع النص السابق",
    suggested: "رد مقترح",
    openTinder: "افتح تيندر",
    help: "المساعدة والإبلاغ عن خطأ",
  },
  es: {
    tabs: ["Matches", "Chats", "Citas", "Resultados"],
    settings: "Ajustes",
    settingsTabs: ["Meta", "Yo", "Seguridad", "App"],
    askOut: "Invitar a salir",
    when: "Cuándo",
    sent: "Mensajes enviados",
    dateWithMia: "Cita con Mia",
    options: "opciones más",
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
      await page.getByRole("button", { name: l.options }).click();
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
      async () => (await chrome.storage.local.get("outbox")).outbox as unknown,
    );
  expect(await read()).toEqual(outbox);
  await check.click();
  await expect(send).toBeEnabled();
  expect((await read()) ?? null).toBeNull();
});
