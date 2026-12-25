import { expect } from "@playwright/test";

import { test } from "../fixtures/extension";
import {
  brandTheme,
  expectNoA11yViolations,
  expectTheme,
  watchErrors,
} from "../helpers/a11y";

/** Labels per panel language. */
const LOCALES = {
  en: {
    paused: "Auto is paused",
    hold: "Autopilot is about to send a message",
    cancel: "Cancel, keep as draft",
  },
  ar: {
    paused: "الوضع التلقائي متوقف مؤقتًا",
    hold: "الوضع التلقائي على وشك إرسال رسالة",
    cancel: "إلغاء، خلّها مسودة",
  },
} as const;

const WIDTHS = [320, 400] as const;

/** A chat, Tinder's markup flagged as changed, and autopilot about to send. */
const seed = (locale: string, mode: "light" | "dark") => ({
  settings: { onboarded: true, disclosureAccepted: 1, locale },
  uiLocale: locale,
  theme: brandTheme(mode),
  conversations: [
    {
      matchId: "m-chat",
      name: "Lea",
      messages: [{ role: "them", content: "Saturday works!" }],
      updatedAt: Date.now() - 60_000,
    },
  ],
  tinderChanged: { which: "composer", at: Date.now(), failing: ["composer"] },
});

for (const [locale, l] of Object.entries(LOCALES))
  for (const mode of ["light", "dark"] as const)
    test(`autopilot hold and paused banners (${locale}, ${mode})`, async ({
      context,
      extensionId,
    }, testInfo) => {
      test.slow(); // two axe scans
      const page = await context.newPage();
      const errors = watchErrors(page);
      await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
      await page.evaluate(
        (data) => chrome.storage.local.set(data),
        seed(locale, mode),
      );
      await page.reload();
      await expectTheme(page, mode);
      await expect(page.getByText(l.paused)).toBeVisible({ timeout: 15_000 });

      // A hold window lasts 10 s: open a fresh one for each check.
      const hold = page.getByRole("region", { name: l.hold });
      const openHold = async () => {
        await page.evaluate(
          (data) => chrome.storage.local.set({ autoHold: data }),
          { matchId: "m-chat", text: "Coffee at Café Sol?", at: Date.now() },
        );
        await expect(hold.getByText("Lea")).toBeVisible();
      };

      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 640 });
        await openHold();
        await expectNoA11yViolations(
          page,
          `banners ${locale} ${mode} ${width}`,
        );
        await page.screenshot({
          path: testInfo.outputPath(`banners-${locale}-${mode}-${width}.png`),
        });
      }

      // Cancel keeps the text as a draft: the hold card goes away.
      await openHold();
      await hold.getByRole("button", { name: l.cancel }).click();
      await expect(hold).toHaveCount(0);
      expect(errors).toEqual([]);
      await page.close();
    });

test("a pause that lifts by itself never flashes its banner", async ({
  context,
  extensionId,
}) => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await page.evaluate(
    (data) => chrome.storage.local.set(data),
    seed("en", "dark"),
  );
  await page.reload();
  await expect(page.getByRole("button", { name: "Settings" })).toBeVisible();

  const seen = page
    .getByText(LOCALES.en.paused)
    .waitFor({ timeout: 11_000 })
    .then(
      () => true,
      () => false,
    );
  // The next check of the Tinder tab finds it readable again.
  await page.waitForTimeout(4000);
  await page.evaluate(() => chrome.storage.local.remove("tinderChanged"));
  expect(await seen).toBe(false);
  await page.close();
});
