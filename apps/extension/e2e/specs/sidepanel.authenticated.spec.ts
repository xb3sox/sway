import { expect } from "@playwright/test";

import { test } from "../fixtures/extension";

test("side panel shows today and navigates across destinations", async ({
  context,
  extensionId,
}) => {
  const panel = await context.newPage();
  await panel.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await panel.waitForLoadState("domcontentloaded");

  const nav = panel.getByRole("navigation");

  // The tab bar proves the shell mounted; the Today heading proves the
  // session + onboarding gates passed and the shared screen rendered.
  await expect(nav.getByRole("button", { name: "Today" })).toBeVisible({
    timeout: 20_000,
  });
  await expect(panel.getByRole("heading", { name: "Today" })).toBeVisible({
    timeout: 20_000,
  });

  await nav.getByRole("button", { name: "Dates" }).click();
  await expect(
    panel.getByRole("button", { name: "Plan a date" }).first(),
  ).toBeVisible({ timeout: 20_000 });

  await nav.getByRole("button", { name: "Settings" }).click();
  await expect(panel.getByText("Your voice")).toBeVisible({ timeout: 20_000 });

  await panel.close();
});
