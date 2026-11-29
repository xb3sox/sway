import { expect } from "@playwright/test";

import { test } from "../fixtures/extension";
import { expectNoA11yViolations } from "../helpers/a11y";

test("side panel opens SWAY's first run", async ({ context, extensionId }) => {
  const page = await context.newPage();

  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await expect(page.getByText("Your AI dating assistant")).toBeVisible({
    timeout: 15_000,
  });
  await page.setViewportSize({ width: 380, height: 760 });
  await expectNoA11yViolations(page, "first run");

  await page.close();
});
