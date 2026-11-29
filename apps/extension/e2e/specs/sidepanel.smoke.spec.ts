import { expect } from "@playwright/test";

import { test } from "../fixtures/extension";
import { expectNoA11yViolations, watchErrors } from "../helpers/a11y";

const LOCALES = {
  en: { title: "Your AI dating assistant", start: "Get started", next: "Next" },
  ar: { title: null, start: "ابدأ", next: "التالي" },
} as const;

test("side panel opens SWAY's first run", async ({ context, extensionId }) => {
  const page = await context.newPage();

  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await expect(page.getByText("Your AI dating assistant")).toBeVisible({
    timeout: 15_000,
  });

  await page.close();
});

for (const [locale, l] of Object.entries(LOCALES)) {
  test(`every first-run step is accessible (${locale})`, async ({
    context,
    extensionId,
  }) => {
    const page = await context.newPage();
    const errors = watchErrors(page);
    await page.setViewportSize({ width: 380, height: 760 });
    await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
    await page.evaluate((settings) => chrome.storage.local.set({ settings }), {
      locale,
    });
    await page.reload();
    if (l.title) await expect(page.getByText(l.title)).toBeVisible();

    // Five steps: welcome, connect, preferences, style, mode.
    for (let step = 1; step <= 5; step += 1) {
      await expect(
        page.getByText(new RegExp(String.raw`^${step}\D+5$`)),
      ).toBeVisible();
      await expectNoA11yViolations(page, `first run ${step}`);
      expect(errors).toEqual([]);
      if (step < 5)
        await page
          .getByRole("button", { name: step === 1 ? l.start : l.next })
          .click();
    }

    await page.close();
  });
}
