import { expect, type BrowserContext, type Page } from "@playwright/test";

import ar from "../../../../packages/i18n/src/translations/ar/extension.json" with { type: "json" };
import en from "../../../../packages/i18n/src/translations/en/extension.json" with { type: "json" };
import es from "../../../../packages/i18n/src/translations/es/extension.json" with { type: "json" };
import { BETA_EXTENSION_ID } from "../../src/config/beta";
import { e2eUser, webBaseUrl } from "../constants";
import { test } from "../fixtures/extension";
import { expectNoA11yViolations } from "../helpers/a11y";
import { LoginPage } from "../pages/login.page";
import { OptionsPage } from "../pages/options.page";

const LOCALES = { en, es, ar } as const;

/** Its own session: signing out must not end the one other specs share. */
test.beforeEach(async ({ context, extensionId }) => {
  test.slow(); // a dev server compiles the dashboard on first visit
  expect(extensionId).toBe(BETA_EXTENSION_ID);
  const page = await context.newPage();
  const login = new LoginPage(page);
  await login.goto();
  await login.waitForReady();
  await login.signIn(e2eUser.email, e2eUser.password);
  await login.waitForDashboard();
  await page.close();
});

const openAppSettings = async (
  page: Page,
  extensionId: string,
  locale: keyof typeof LOCALES,
) => {
  const l = LOCALES[locale];
  await page.setViewportSize({ width: 380, height: 760 });
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await page.evaluate((data) => chrome.storage.local.set(data), {
    settings: { onboarded: true, disclosureAccepted: 1, locale },
    uiLocale: locale,
  });
  await page.reload();
  await page.getByRole("button", { name: l.settings.title }).click();
  await page.getByRole("tab", { name: l.settings.tab.app }).click();
};

const errorToast = (page: Page) =>
  page.locator('[data-slot="toast-title"][data-type="error"]');

/** What the server knows, asked with the browser's own cookies. */
const fromServer = async (context: BrowserContext, path: string) => {
  const res = await context.request.get(`${webBaseUrl}${path}`);
  expect(res.status()).toBe(200);
  return res.json();
};

test("signs out from the panel", async ({ context, extensionId }) => {
  const page = await context.newPage();
  await openAppSettings(page, extensionId, "en");
  expect(await fromServer(context, "/api/auth/get-session")).toMatchObject({
    user: { email: e2eUser.email },
  });

  await page.getByRole("button", { name: en.account.signOut }).click();

  await expect(page.getByRole("link", { name: en.account.signIn })).toBeVisible(
    { timeout: 15_000 },
  );
  await expect(errorToast(page)).toHaveCount(0);
  expect(await fromServer(context, "/api/auth/get-session")).toBeNull();
});

test("turning sync off deletes the synced data", async ({
  context,
  extensionId,
}) => {
  const page = await context.newPage();
  await openAppSettings(page, extensionId, "en");
  const sync = page.getByRole("switch", { name: en.settings.sync });

  await sync.click();
  await expect
    .poll(() => fromServer(context, "/api/yovlo/sync"), { timeout: 20_000 })
    .not.toBeNull();

  await sync.click();
  await expect
    .poll(() => fromServer(context, "/api/yovlo/sync"), { timeout: 20_000 })
    .toBeNull();
});

test("a failed sign-out says so in every language", async ({
  context,
  extensionId,
}, testInfo) => {
  await context.route("**/api/auth/sign-out", (route) =>
    route.fulfill({ status: 403, json: { message: "Invalid origin" } }),
  );
  for (const locale of ["en", "es", "ar"] as const) {
    const l = LOCALES[locale];
    const page = await context.newPage();
    await openAppSettings(page, extensionId, locale);
    const signOut = page.getByRole("button", { name: l.account.signOut });
    await signOut.click();

    await expect(errorToast(page)).toHaveText(l.account.signOutFailed);
    // Not covered by the bottom bar.
    await errorToast(page).click({ trial: true });
    await expect(signOut).toBeEnabled();
    await expectNoA11yViolations(page, `sign-out failed (${locale})`);
    for (const mode of ["light", "dark"] as const) {
      await page.evaluate((theme) => chrome.storage.local.set({ theme }), {
        mode,
      });
      await expect(page.locator("html")).toHaveClass(new RegExp(mode));
      await page.screenshot({
        animations: "disabled",
        path: testInfo.outputPath(`sign-out-failed-${locale}-${mode}.png`),
      });
    }
    await page.close();
  }

  // The account menu on the options page says it too, offline included.
  await context.unroute("**/api/auth/sign-out");
  await context.route("**/api/auth/sign-out", (route) => route.abort());
  const page = await context.newPage();
  const options = new OptionsPage(page, extensionId);
  await options.open();
  await page.evaluate(() => chrome.storage.local.set({ uiLocale: "en" }));
  await page.reload();
  await options.userMenu().click();
  await page.getByRole("menuitem", { name: "Log out" }).click();
  await expect(errorToast(page)).toHaveText(en.account.signOutFailed);
  expect(await fromServer(context, "/api/auth/get-session")).not.toBeNull();

  // Back online, the same menu item signs out.
  await context.unroute("**/api/auth/sign-out");
  await options.userMenu().click();
  await page.getByRole("menuitem", { name: "Log out" }).click();
  await expect(options.signInLink()).toBeVisible({ timeout: 15_000 });
});
