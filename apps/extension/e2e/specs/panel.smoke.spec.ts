import { expect } from "@playwright/test";

import { test } from "../fixtures/extension";

import type { Page } from "@playwright/test";

const DAY = 86_400_000;
const now = Date.now();

/** A small, realistic panel state: a new match, a chat with a draft, a date. */
const seed = {
  settings: { onboarded: true, locale: "en" },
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

/** Collects console errors and page crashes for one page. */
const watchErrors = (page: Page) => {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
};

/** The screen rendered: no error boundary, no console error so far. */
const expectHealthy = async (page: Page, errors: string[]) => {
  await expect(
    page.getByText("Something went wrong, please try again."),
  ).toHaveCount(0);
  expect(errors).toEqual([]);
};

test("every panel screen opens with seeded data", async ({
  context,
  extensionId,
}) => {
  const page = await context.newPage();
  const errors = watchErrors(page);
  // Side-panel size, as users see it (and as the store captures use).
  await page.setViewportSize({ width: 380, height: 760 });
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await page.evaluate((data) => chrome.storage.local.set(data), seed);
  await page.reload();

  // Today is the first screen.
  await expect(page.getByRole("radiogroup", { name: "Mode" })).toBeVisible();
  await expectHealthy(page, errors);

  const tab = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();

  await tab("Matches");
  await expect(page.getByText("Noa").first()).toBeVisible();
  await expectHealthy(page, errors);

  await tab("Chats");
  await expect(page.getByText("Lea").first()).toBeVisible();
  await expectHealthy(page, errors);

  // A chat: the thread and YOVLO's draft.
  await page.getByText("Lea").first().click();
  await expect(page.getByText("Lazy one, lots of coffee :)")).toBeVisible();
  const draft = page.getByRole("textbox", { name: "Suggested reply" });
  await expect(draft).toBeVisible();
  await expect(draft).toHaveValue("Coffee sounds perfect, any favorite spot?");
  await expectHealthy(page, errors);

  // Plan a date, from the chat's Ask out.
  await page.getByRole("button", { name: /^Ask out/ }).click();
  await expect(page.getByText("When", { exact: true }).first()).toBeVisible();
  await expectHealthy(page, errors);

  await tab("Dates");
  await expect(page.getByText("Date with Mia")).toBeVisible();
  await expectHealthy(page, errors);

  await tab("Insights");
  // The seeded activity shows up: exactly one send in the last 7 days.
  await expect(page.getByText("Messages sent").locator("..")).toHaveText(
    /^\s*1\s*Messages sent\s*$/,
  );
  await expectHealthy(page, errors);

  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.getByRole("tab", { name: /safety/i })).toBeVisible();
  await expectHealthy(page, errors);

  await page.close();
});
