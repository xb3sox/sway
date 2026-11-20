import { expect } from "@playwright/test";

import { test } from "../fixtures/extension";

test("side panel shows the sign-in gate when logged out", async ({
  context,
  extensionId,
}) => {
  const panel = await context.newPage();
  await panel.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await panel.waitForLoadState("domcontentloaded");

  await expect(
    panel.getByText("Sign in to SWAY", { exact: false }),
  ).toBeVisible({ timeout: 15_000 });
  await panel.close();
});
