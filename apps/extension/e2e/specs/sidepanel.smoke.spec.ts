import { expect } from "@playwright/test";

import { test } from "../fixtures/extension";
import {
  brandTheme,
  expectNoA11yViolations,
  expectTheme,
  watchErrors,
} from "../helpers/a11y";

const LOCALES = {
  en: {
    title: "Your AI dating assistant",
    start: "Get started",
    accept: "I understand, accept",
    next: "Next",
  },
  ar: { title: null, start: "ابدأ", accept: "فهمت، أوافق", next: "التالي" },
} as const;

test("side panel opens YOVLO's first run", async ({ context, extensionId }) => {
  const page = await context.newPage();

  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await expect(page.getByText("Your AI dating assistant")).toBeVisible({
    timeout: 15_000,
  });

  await page.close();
});

for (const [locale, l] of Object.entries(LOCALES))
  for (const mode of ["light", "dark"] as const)
    test(`every first-run step is accessible (${locale}, ${mode})`, async ({
      context,
      extensionId,
    }) => {
      test.slow(); // an axe scan per screen
      const page = await context.newPage();
      const errors = watchErrors(page);
      await page.setViewportSize({ width: 380, height: 760 });
      await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
      // The shipped theme, set explicitly: a checked-in default may differ.
      await page.evaluate((data) => chrome.storage.local.set(data), {
        settings: { locale },
        theme: brandTheme(mode),
      });
      await page.reload();
      await expectTheme(page, mode);
      if (l.title) await expect(page.getByText(l.title)).toBeVisible();

      // Seven steps: welcome, data disclosure (Accept), connect, preferences,
      // style, privacy, mode.
      const names = [l.start, l.accept];
      for (let step = 1; step <= 7; step += 1) {
        await expect(
          page.getByText(new RegExp(String.raw`^${step}\D+7$`)),
        ).toBeVisible();
        await expectNoA11yViolations(page, `first run ${step}`);
        expect(errors).toEqual([]);
        if (step < 7)
          await page
            .getByRole("button", { name: names[step - 1] ?? l.next })
            .click();
      }

      await page.close();
    });

test("a data-practice change asks an onboarded user to accept again", async ({
  context,
  extensionId,
}) => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  // Onboarded, but accepted an older disclosure (or none).
  await page.evaluate((data) => chrome.storage.local.set(data), {
    settings: { onboarded: true, disclosureAccepted: 0, locale: "en" },
  });
  await page.reload();
  const accept = page.getByRole("button", { name: "I understand, accept" });
  await expect(accept).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Read the privacy policy" }),
  ).toBeVisible();
  await expectNoA11yViolations(page, "data disclosure");
  await accept.click();
  await expect(accept).toBeHidden();
  await page.close();
});
