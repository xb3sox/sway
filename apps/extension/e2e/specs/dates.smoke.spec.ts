import { expect } from "@playwright/test";

import { test } from "../fixtures/extension";

const DAY = 86_400_000;
const thread = (matchId: string, name: string, date: object) => ({
  matchId,
  name,
  messages: [{ role: "them", content: "hi" }],
  updatedAt: Date.now(),
  date: { at: Date.now(), ...date },
});

test("Dates shows confirmed, proposed and day-not-set cards", async ({
  context,
  extensionId,
}) => {
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);

  // Seeded straight into the extension's storage: first run done, three dates.
  await page.evaluate(
    async (conversations) => {
      await chrome.storage.local.set({
        settings: { onboarded: true, disclosureAccepted: 1, locale: "en" },
        conversations,
      });
    },
    [
      thread("c", "Ana", {
        stage: "confirmed",
        when: new Date(Date.now() + DAY).toISOString(),
        place: "Café Sol",
      }),
      thread("p", "Bea", {
        stage: "proposed",
        when: new Date(Date.now() + 2 * DAY).toISOString(),
      }),
      // Free text a model once wrote: used to crash the whole panel.
      thread("x", "Cal", { stage: "proposed", when: "Sat 7 pm" }),
    ],
  );
  await page.reload();
  await page.getByRole("button", { name: "Dates", exact: true }).click();

  const cards = page.getByText(/^Date with /);
  await expect(cards).toHaveText([
    "Date with Ana",
    "Date with Bea",
    "Date with Cal",
  ]);
  await expect(page.getByText("Day not set")).toBeVisible();
  await expect(page.getByRole("button", { name: "Set day" })).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Confirm" })).toHaveCount(1);
  await expect(page.getByText("Something went wrong")).toHaveCount(0);

  await page.setViewportSize({ width: 380, height: 760 });
  await page.screenshot({ path: "e2e/test-results/dates-states.png" });

  await page.getByRole("button", { name: "Edit date" }).first().click();
  await expect(page.getByPlaceholder("Place (optional)")).toHaveValue(
    "Café Sol",
  );
  const remove = page.getByRole("button", { name: "Remove date" });
  await remove.click();
  await page.getByRole("button", { name: "Keep date" }).click();
  await remove.click();
  await remove.click();
  await expect(page.getByText("Date with Ana")).toHaveCount(0);
  await expect(page.getByText("Date with Bea")).toBeVisible();
  await page.getByRole("button", { name: "Set day" }).click();
  await expect(page.getByText("When")).toBeVisible();
  expect(errors).toEqual([]);

  await page.close();
});

test("An invitation that wasn't sent keeps its text, day and time", async ({
  context,
  extensionId,
}) => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  // Later than the seven days on offer, at a time that isn't a preset.
  const when = new Date();
  when.setDate(when.getDate() + 10);
  when.setHours(20, 30, 0, 0);
  await page.evaluate(
    async ({ conversations, outbox }) => {
      await chrome.storage.local.set({
        settings: { onboarded: true, disclosureAccepted: 1, locale: "en" },
        conversations,
        outbox,
      });
    },
    {
      conversations: [thread("a", "Ana", { stage: "proposed" })],
      outbox: {
        id: "1",
        matchId: "a",
        text: "Dinner at Sol?",
        at: Date.now(),
        failed: true,
        plan: { when: when.toISOString(), place: "Café Sol" },
      },
    },
  );
  await page.reload();
  await page.getByRole("button", { name: "Chats", exact: true }).click();
  await page.getByRole("button", { name: /Ana/ }).first().click();
  await page.getByRole("button", { name: "Edit date" }).click();

  const text = page.getByLabel("Invitation (edit if you like)");
  await expect(text).toHaveValue("Dinner at Sol?");
  await expect(page.getByPlaceholder("Place (optional)")).toHaveValue(
    "Café Sol",
  );
  await expect(page.getByRole("radio", { name: /8:30/ })).toBeChecked();
  const send = page.getByRole("button", { name: "Send invitation" });
  await expect(send).toBeEnabled();

  // Changing the plan asks for another look and keeps the user's words.
  await page.getByRole("radio", { name: /^4\sPM$/ }).click();
  await expect(send).toHaveCount(0);
  await expect(text).toHaveValue("Dinner at Sol?");
  await page.getByRole("button", { name: "Use this text" }).click();
  await expect(send).toBeEnabled();

  await page.setViewportSize({ width: 380, height: 1100 });
  await page.screenshot({
    path: "e2e/test-results/plan-retry.png",
    fullPage: true,
  });
  await page.close();
});
