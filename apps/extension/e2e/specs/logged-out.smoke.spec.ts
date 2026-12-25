import { expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { test } from "../fixtures/extension";
import { expectNoA11yViolations, watchErrors } from "../helpers/a11y";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Tinder's saved login page: served in place of tinder.com, no live call. */
const LOGIN_HTML = readFileSync(
  path.resolve(
    __dirname,
    "../../src/modules/yovlo/lib/__fixtures__/tinder-login.html",
  ),
  "utf8",
);

const LOCALES = {
  en: {
    title: "Log in to Tinder",
    closed: "Tinder is closed",
    openTinder: "Open Tinder",
  },
  ar: {
    title: "سجّل الدخول إلى تيندر",
    closed: "تيندر مغلق",
    openTinder: "افتح تيندر",
  },
  es: {
    title: "Inicia sesión en Tinder",
    closed: "Tinder está cerrado",
    openTinder: "Abrir Tinder",
  },
} as const;

for (const [locale, l] of Object.entries(LOCALES))
  test(`Today asks to log in when Tinder is logged out (${locale})`, async ({
    context,
    extensionId,
  }, testInfo) => {
    await context.route(/^https:\/\/([\w-]+\.)?tinder\.com\//, (route) =>
      route.fulfill({ contentType: "text/html", body: LOGIN_HTML }),
    );

    const panel = await context.newPage();
    const errors = watchErrors(panel);
    await panel.setViewportSize({ width: 380, height: 760 });
    await panel.goto(`chrome-extension://${extensionId}/sidepanel.html`);
    await panel.evaluate((data) => chrome.storage.local.set(data), {
      settings: { onboarded: true, disclosureAccepted: 1, locale },
      uiLocale: locale,
    });
    await panel.reload();

    // One button to press, without a Tinder tab and when signed out.
    const openTinder = panel.getByRole("button", { name: l.openTinder });
    await expect(
      panel.getByRole("status").filter({ hasText: l.closed }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(openTinder).toHaveCount(1);

    // The content script runs on the fixture and flags the login page.
    const tinder = await context.newPage();
    await tinder.goto("https://tinder.com/");

    const status = panel.getByRole("status").filter({ hasText: l.title });
    await expect(status).toBeVisible({ timeout: 15_000 });
    await expect(
      status.getByRole("button", { name: l.openTinder }),
    ).toBeVisible();
    await expect(openTinder).toHaveCount(1);
    await expectNoA11yViolations(panel, `today logged out (${locale})`);
    await panel.screenshot({
      path: testInfo.outputPath(`today-logged-out-${locale}.png`),
    });
    expect(errors).toEqual([]);
  });
