import { expect } from "@playwright/test";

import { test } from "../fixtures/extension";
import { expectNoA11yViolations } from "../helpers/a11y";

import type { Page } from "@playwright/test";

const DAY = 86_400_000;
const now = Date.now();

/** A small, realistic panel state: a new match, a chat with a draft, a date. */
const seed = {
  settings: { onboarded: true },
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
      draft: { text: "Coffee sounds perfect, any favorite spot?", at: now },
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

/**
 * Collects console errors, page crashes and failed extension requests for one
 * page. A failed third-party request (analytics with a test key) is the test
 * build's, not the panel's, so it's judged by its URL rather than its console
 * line.
 */
const watchErrors = (page: Page) => {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().startsWith("Failed to load resource"))
      errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400 && r.url().startsWith("chrome-extension://"))
      errors.push(`${r.status()} ${r.url()}`);
  });
  return errors;
};

/** Labels the test clicks, per panel language. */
const LOCALES = {
  en: {
    tabs: ["Matches", "Chats", "Dates", "Insights"],
    settings: "Settings",
    safety: "Safety",
    mode: "Mode",
    askOut: "Ask out",
    when: "When",
    sent: "Messages sent",
    dateWithMia: "Date with Mia",
    suggested: "Suggested reply",
  },
  ar: {
    tabs: ["المطابقات", "المحادثات", "المواعيد", "النتائج"],
    settings: "الإعدادات",
    safety: "الأمان",
    mode: "الوضع",
    askOut: "اطلب موعد",
    when: "متى",
    sent: "رسائل مرسلة",
    dateWithMia: "موعد مع Mia",
    suggested: "رد مقترح",
  },
} as const;

/**
 * The screen rendered: no error boundary, no console error so far, and no
 * WCAG 2.2 AA violation axe can find (CONSTRAINTS.md: 0 axe violations).
 */
const expectHealthy = async (page: Page, errors: string[], screen: string) => {
  await expect(page.getByText(/Something went wrong|حدث خطأ/)).toHaveCount(0);
  expect(errors).toEqual([]);
  await expectNoA11yViolations(page, screen);
};

for (const [locale, l] of Object.entries(LOCALES)) {
  test(`every panel screen opens with seeded data (${locale})`, async ({
    context,
    extensionId,
  }) => {
    const page = await context.newPage();
    const errors = watchErrors(page);
    // Side-panel size, as users see it (and as the store captures use).
    await page.setViewportSize({ width: 380, height: 760 });
    await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
    await page.evaluate((data) => chrome.storage.local.set(data), {
      ...seed,
      settings: { ...seed.settings, locale },
    });
    await page.reload();
    // Arabic lays the panel out right to left.
    await expect(page.locator("[dir]").first()).toHaveAttribute(
      "dir",
      locale === "ar" ? "rtl" : "ltr",
    );

    // Today is the first screen.
    await expect(page.getByRole("radiogroup", { name: l.mode })).toBeVisible();
    await expectHealthy(page, errors, "today");

    const tab = (name: string) =>
      page.getByRole("button", { name, exact: true }).click();
    const [matches, chats, dates, insights] = l.tabs;

    await tab(matches);
    await expect(page.getByText("Noa").first()).toBeVisible();
    await expectHealthy(page, errors, "matches");

    await tab(chats);
    await expect(page.getByText("Lea").first()).toBeVisible();
    await expectHealthy(page, errors, "chats");

    // A chat: the thread and YOVLO's draft.
    await page.getByText("Lea").first().click();
    await expect(page.getByText("Lazy one, lots of coffee :)")).toBeVisible();
    const draft = page.getByRole("textbox", { name: l.suggested });
    await expect(draft).toBeVisible();
    await expect(draft).toHaveValue(
      "Coffee sounds perfect, any favorite spot?",
    );
    await expectHealthy(page, errors, "chat");

    // Plan a date, from the chat's Ask out.
    await page
      .getByRole("button", { name: new RegExp(`^${l.askOut}`) })
      .click();
    await expect(page.getByText(l.when, { exact: true }).first()).toBeVisible();
    await expectHealthy(page, errors, "plan");

    await tab(dates);
    await expect(page.getByText(l.dateWithMia)).toBeVisible();
    await expectHealthy(page, errors, "dates");

    await tab(insights);
    // The seeded activity shows up: exactly one send in the last 7 days.
    await expect(page.getByText(l.sent).locator("..")).toHaveText(
      new RegExp(String.raw`^\s*1\s*${l.sent}\s*$`),
    );
    await expectHealthy(page, errors, "insights");

    await page.getByRole("button", { name: l.settings }).click();
    await expect(page.getByRole("tab", { name: l.safety })).toBeVisible();
    await expectHealthy(page, errors, "settings");

    await page.close();
  });
}
