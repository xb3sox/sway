import { expect } from "@playwright/test";

import { test } from "../fixtures/extension";

test("side panel opens YOVLO's first run", async ({ context, extensionId }) => {
  const page = await context.newPage();

  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await expect(page.getByText("Your AI dating assistant")).toBeVisible({
    timeout: 15_000,
  });

  await page.close();
});
