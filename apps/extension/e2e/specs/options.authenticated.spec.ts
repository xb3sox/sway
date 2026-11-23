import { expect } from "@playwright/test";

import { test } from "../fixtures/extension";
import { OptionsPage } from "../pages/options.page";

test("authenticated options page shows the user menu", async ({
  optionsPage,
  extensionId,
}) => {
  const options = new OptionsPage(optionsPage, extensionId);

  await options.open();
  await options.waitForReady();
  await expect(options.userMenu()).toBeVisible({ timeout: 15_000 });
});
