import { expect } from "@playwright/test";

import { test } from "../fixtures/extension";
import { expectNoA11yViolations } from "../helpers/a11y";

/** An AI that can't be reached: chat and plan-date say why, not "No AI connected". */
const LOCALES = [
  {
    locale: "en",
    chats: "Chats",
    dates: "Dates",
    write: "Write a reply",
    setDay: "Set day",
    invite: "Write invitation",
    none: "No AI connected.",
  },
  {
    locale: "ar",
    chats: "المحادثات",
    dates: "المواعيد",
    write: "اكتب ردًا",
    setDay: "حدد اليوم",
    invite: "اكتب الدعوة",
    none: "لا يوجد ذكاء اصطناعي متصل.",
  },
] as const;

for (const l of LOCALES) {
  test(`draft errors name the cause (${l.locale})`, async ({
    context,
    extensionId,
  }) => {
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);

    await page.evaluate(
      async ({ locale }) => {
        await chrome.storage.local.set({
          settings: {
            onboarded: true,
            locale,
            aiProvider: "ollama",
            ollamaModel: "m",
            ollamaUrl: "http://127.0.0.1:9",
          },
          conversations: [
            {
              matchId: "x",
              name: "Cal",
              messages: [{ role: "them", content: "hi, how was your day?" }],
              updatedAt: Date.now(),
              date: { at: Date.now(), stage: "proposed", when: "Sat 7 pm" },
            },
          ],
        });
      },
      { locale: l.locale },
    );
    await page.reload();
    await page.setViewportSize({ width: 390, height: 844 });

    await page.getByRole("button", { name: l.chats, exact: true }).click();
    await page.getByText("Cal").first().click();
    await page.getByRole("button", { name: l.write }).click();
    const chatError = page.locator("p.text-destructive");
    await expect(chatError).toBeVisible({ timeout: 20_000 });
    await expect(chatError).not.toHaveText(l.none);
    await page.screenshot({
      path: `e2e/test-results/draft-error-chat-${l.locale}.png`,
      fullPage: true,
    });
    await expectNoA11yViolations(page, "chat");
    const chatText = await chatError.textContent();

    await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
    await page.getByRole("button", { name: l.dates, exact: true }).click();
    await page.getByRole("button", { name: l.setDay }).click();
    await page.getByRole("button", { name: l.invite }).click();
    const planError = page.locator("p.text-destructive");
    await expect(planError).toBeVisible({ timeout: 20_000 });
    await expect(planError).not.toHaveText(l.none);
    await page.screenshot({
      path: `e2e/test-results/draft-error-plan-${l.locale}.png`,
      fullPage: true,
    });
    await expectNoA11yViolations(page, "plan");

    // Both screens name the same cause.
    await expect(planError).toHaveText(chatText ?? "");
    expect(errors).toEqual([]);
    await page.close();
  });
}
