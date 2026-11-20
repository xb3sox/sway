import { expect } from "@playwright/test";

import { test } from "../fixtures/extension";
import { PopupPage } from "../pages/popup.page";

test("authenticated popup shows today's action and the side panel control", async ({
  popupPage,
  extensionId,
}) => {
  const popup = new PopupPage(popupPage, extensionId);

  await popup.open();
  await popup.waitForGate();
  await expect(popup.openSidePanelButton()).toBeVisible({ timeout: 15_000 });
});
