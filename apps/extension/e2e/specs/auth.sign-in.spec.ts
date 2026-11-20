import { expect } from "@playwright/test";

import { e2eUser } from "../constants";
import { test } from "../fixtures/extension";
import { LoginPage } from "../pages/login.page";
import { PopupPage } from "../pages/popup.page";

test.describe.configure({ mode: "serial" });

test("user can sign in from the popup via the web app", async ({
  context,
  popupPage,
  extensionId,
}) => {
  const popup = new PopupPage(popupPage, extensionId);

  await popup.open();
  await expect(popup.signInLink()).toBeVisible({ timeout: 15_000 });

  const loginPagePromise = context.waitForEvent("page");
  await popup.signInLink().click();

  const loginPage = await loginPagePromise;
  const login = new LoginPage(loginPage);

  await login.waitForReady();
  await login.dismissConsent();
  await login.signIn(e2eUser.email, e2eUser.password);
  await login.waitForDashboard();
  await loginPage.close();

  // The session is shared with the web app, so the popup gate flips to the
  // signed-in state without any extension-local credential storage. Assert
  // the signed-in control specifically — the sign-in link must be gone.
  await popupPage.reload();
  await expect(popup.openSidePanelButton()).toBeVisible({ timeout: 15_000 });
  await expect(popup.signInLink()).not.toBeVisible();
});
