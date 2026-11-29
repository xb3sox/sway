import { expect } from "@playwright/test";

import { e2eUser } from "../constants";
import { test } from "../fixtures/extension";
import { LoginPage } from "../pages/login.page";
import { OptionsPage } from "../pages/options.page";

test.describe.configure({ mode: "serial" });

test("user can sign in from the options page via the web app", async ({
  context,
  optionsPage,
  extensionId,
}) => {
  test.slow(); // a dev server compiles the dashboard on first visit
  const options = new OptionsPage(optionsPage, extensionId);

  await options.waitForReady();
  await expect(options.signInLink()).toBeVisible();

  const loginPagePromise = context.waitForEvent("page");
  await options.signInLink().click();

  const loginPage = await loginPagePromise;
  const login = new LoginPage(loginPage);

  await login.waitForReady();
  await login.signIn(e2eUser.email, e2eUser.password);
  await login.waitForDashboard();
  await loginPage.close();

  await optionsPage.reload();
  await expect(options.userMenu()).toBeVisible({ timeout: 15_000 });
});
