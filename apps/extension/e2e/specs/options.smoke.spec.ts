import { expect } from "@playwright/test";

import { test } from "../fixtures/extension";
import { OptionsPage } from "../pages/options.page";

test("options page renders and background messaging responds", async ({
  optionsPage,
  extensionId,
}) => {
  const options = new OptionsPage(optionsPage, extensionId);

  await options.waitForReady();

  await expect(
    optionsPage.getByRole("link", { name: "Learn more" }),
  ).toBeVisible();
  await expect(options.main()).toContainText("app/options");
});

test("options page shows sign-in affordance when logged out", async ({
  optionsPage,
  extensionId,
}) => {
  const options = new OptionsPage(optionsPage, extensionId);

  await options.waitForReady();
  await expect(options.signInLink()).toBeVisible();
});
