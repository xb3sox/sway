import { expect } from "@playwright/test";

import { test } from "../fixtures/extension";
import { expectNoA11yViolations, watchErrors } from "../helpers/a11y";

const DAY = 86_400_000;

/** Labels per panel language. */
const LOCALES = {
  en: { title: "Two quick questions", send: "Send", skip: "No thanks" },
  es: { title: "Dos preguntas rápidas", send: "Enviar", skip: "No, gracias" },
  ar: { title: "سؤالان سريعان", send: "إرسال", skip: "لا، شكرًا" },
} as const;

const WIDTHS = [390, 1440] as const;

/** Onboarded a week ago with usage stats on: the survey is due. */
const seed = (locale: string, consent: boolean) => ({
  settings: { onboarded: true, disclosureAccepted: 1, locale },
  uiLocale: locale,
  telemetryConsent: consent,
  survey: { firstUsedAt: Date.now() - 8 * DAY },
});

for (const [locale, l] of Object.entries(LOCALES)) {
  test(`tester survey shows once a week in (${locale})`, async ({
    context,
    extensionId,
  }, testInfo) => {
    const page = await context.newPage();
    const errors = watchErrors(page);
    await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
    await page.evaluate(
      (data) => chrome.storage.local.set(data),
      seed(locale, true),
    );
    await page.reload();

    await expect(page.getByText(l.title)).toBeVisible({ timeout: 15_000 });
    const send = page.getByRole("button", { name: l.send, exact: true });
    await expect(send).toBeDisabled();
    await page.getByRole("radio", { name: "9", exact: true }).click();

    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await expectNoA11yViolations(page, `survey ${locale} ${width}`);
      await page.screenshot({
        path: testInfo.outputPath(`survey-${locale}-${width}.png`),
        fullPage: true,
      });
    }

    await send.click();
    await expect(page.getByText(l.title)).toHaveCount(0);
    const { survey } = await page.evaluate(() =>
      chrome.storage.local.get("survey"),
    );
    expect(survey).toMatchObject({ doneAt: expect.any(Number) });

    await page.reload();
    await expect(page.getByText(l.title)).toHaveCount(0);
    expect(errors).toEqual([]);
    await page.close();
  });
}

test("tester survey stays hidden with usage stats off", async ({
  context,
  extensionId,
}) => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await page.evaluate(
    (data) => chrome.storage.local.set(data),
    seed("en", false),
  );
  await page.reload();

  await expect(page.getByRole("button", { name: "Settings" })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(LOCALES.en.title)).toHaveCount(0);
  await page.close();
});
