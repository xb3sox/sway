import { expect } from "@playwright/test";

import { test } from "../fixtures/extension";
import { OptionsPage } from "../pages/options.page";

test("options page renders SWAY's account page", async ({
  optionsPage,
  extensionId,
}) => {
  const options = new OptionsPage(optionsPage, extensionId);

  await options.waitForReady();

  await expect(options.main()).toContainText("side panel");
});

test("options page shows sign-in affordance when logged out", async ({
  optionsPage,
  extensionId,
}) => {
  const options = new OptionsPage(optionsPage, extensionId);

  await options.waitForReady();
  await expect(options.signInLink()).toBeVisible();
});
