import { expect } from "@playwright/test";

import { test } from "../fixtures/extension";
import { PopupPage } from "../pages/popup.page";

test("popup renders the sign-in gate when logged out", async ({
  popupPage,
  extensionId,
}) => {
  const popup = new PopupPage(popupPage, extensionId);

  await popup.open();
  await expect(popup.signInLink()).toBeVisible({ timeout: 15_000 });
});
