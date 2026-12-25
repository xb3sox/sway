import { expect } from "@playwright/test";

import ar from "../../../../packages/i18n/src/translations/ar/extension.json" with { type: "json" };
import en from "../../../../packages/i18n/src/translations/en/extension.json" with { type: "json" };
import { test } from "../fixtures/extension";
import { answerRegion } from "../helpers/region";

for (const [locale, strings] of [
  ["ar", ar],
  ["en", en],
] as const) {
  test(`provider control at 320px (${locale})`, async ({
    context,
    extensionId,
  }, testInfo) => {
    const page = await context.newPage();
    await page.setViewportSize({ width: 320, height: 680 });
    await page.addInitScript(() => {
      Object.defineProperty(globalThis, "LanguageModel", {
        configurable: true,
        value: {
          availability: async () => "available",
          create: async () => ({
            prompt: async () => "OK",
            destroy: () => undefined,
          }),
        },
      });
    });
    await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
    await page.evaluate(
      (locale) =>
        chrome.storage.local.set({
          uiLocale: locale,
          settings: {
            onboarded: true,
            disclosureAccepted: 1,
            locale,
            aiProvider: "builtin",
          },
        }),
      locale,
    );
    await page.reload();
    await page.getByRole("button", { name: strings.settings.title }).click();
    await page.getByRole("tab", { name: strings.settings.tab.app }).click();
    await expect(
      page.getByText(strings.ai.browserReady, { exact: true }),
    ).toBeVisible();
    await page.getByText(strings.ai.advanced, { exact: true }).click();
    const selector = page.getByRole("combobox", { name: strings.ai.use });
    await selector.click();
    const popup = page.getByRole("listbox");
    await expect(popup).toBeVisible();
    const direction = await popup.evaluate(
      (el) => getComputedStyle(el).direction,
    );
    expect(
      direction,
      "portaled controls must inherit the selected locale direction",
    ).toBe(locale === "ar" ? "rtl" : "ltr");
    const box = await popup.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(321);
    await popup
      .getByRole("option", { name: strings.settings.ai.builtin, exact: true })
      .click();
    await expect(selector).toContainText(strings.settings.ai.builtin);
    await expect(popup).toHaveCount(0);
    await selector.click();
    await expect(selector).toHaveAttribute("aria-expanded", "true");
    await expect(popup).toBeVisible();
    await expect(page.locator("[data-slot=select-content]")).toHaveCSS(
      "opacity",
      "1",
    );
    await page.screenshot({
      path: testInfo.outputPath(`provider-${locale}.png`),
    });
    await page.keyboard.press("Escape");
    await expect(popup).toHaveCount(0);
    await expect(selector).toBeFocused();
    await page
      .getByRole("button", { name: strings.settings.test, exact: true })
      .first()
      .click();
    await expect(
      page.getByText(
        strings.ai.using.replace("{{name}}", strings.settings.ai.builtin),
        { exact: true },
      ),
    ).toBeVisible();
    await page.getByRole("navigation").getByRole("button").first().click();
    await page.getByRole("button", { name: strings.settings.title }).click();
    await page.getByRole("tab", { name: strings.settings.tab.app }).click();
    await expect(
      page.getByText(strings.ai.browserReady, { exact: true }),
    ).toBeVisible();
    await page.close();
  });
}

// Synthetic runtime flag: must not falsely blame Tinder for an intentional disable.
test("remote disable explains the actual cause", async ({
  context,
  extensionId,
}) => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await page.evaluate(() =>
    chrome.storage.local.set({
      settings: { onboarded: true, disclosureAccepted: 1, locale: "en" },
      uiLocale: "en",
    }),
  );
  await answerRegion(context, page, true);
  await page.reload();
  await expect(page.getByRole("button", { name: "Settings" })).toBeVisible();
  await page.evaluate(() =>
    chrome.storage.local.set({
      killSwitches: { automation: false, photos: true },
    }),
  );
  await expect(
    page.getByText(en.status.autoDisabledDesc, { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(en.status.autoPausedDesc, { exact: true }),
  ).toHaveCount(0);
  await page.close();
});
