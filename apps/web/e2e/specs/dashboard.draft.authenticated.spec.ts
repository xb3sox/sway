import { expect, test } from "@playwright/test";

import { dismissPreviewConsent } from "../helpers/preview-consent";

test("settings protects unsaved edits across tab switches and dismissal", async ({
  page,
  baseURL,
}, testInfo) => {
  test.skip(
    !baseURL || !["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname),
    "Local synthetic user only",
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/dashboard");
  await dismissPreviewConsent(page);
  const settings = page
    .locator('[data-slot="sidebar-content"]')
    .getByRole("button", { name: "Settings", exact: true });
  await settings.click();
  const dialog = page.getByRole("dialog");
  const name = dialog.locator("#user-edit-name");
  const originalName = await name.inputValue();
  await name.fill("Temporary draft");
  await expect(dialog.getByRole("combobox")).toBeDisabled();
  await dialog.getByRole("tab", { name: "Security" }).click();
  await dialog.getByRole("tab", { name: "General" }).click();
  await expect(name).toHaveValue("Temporary draft");
  await page.keyboard.press("Escape");
  await expect(dialog.getByRole("alert")).toContainText(
    "Discard unsaved changes?",
  );
  await expect(
    dialog.getByRole("button", { name: "Keep editing" }),
  ).toBeFocused();
  await page.screenshot({
    animations: "disabled",
    path: testInfo.outputPath("discard-warning.png"),
  });
  // Nothing left to discard once the old name is typed back.
  await name.fill(originalName);
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await name.fill("Temporary draft");
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await dialog.getByRole("button", { name: "Keep editing" }).click();
  await expect(name).toHaveValue("Temporary draft");
  await dialog
    .getByRole("button", { name: "Close", exact: true })
    .last()
    .click();
  await dialog.getByRole("button", { name: "Discard", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await settings.click();
  await expect(name).toHaveValue(originalName);
  await expect(dialog.getByRole("combobox")).toBeEnabled();

  await dialog.getByRole("tab", { name: "Security" }).click();
  await dialog.getByText("Email", { exact: true }).first().click();
  const email = dialog.locator("#user-edit-email");
  await expect(email).toBeVisible();
  const originalEmail = await email.inputValue();
  await email.fill("fictional@example.invalid");
  await page.keyboard.press("Escape");
  await expect(dialog.getByRole("alert")).toContainText(
    "Discard unsaved changes?",
  );
  await dialog.getByRole("button", { name: "Discard", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await settings.click();
  await dialog.getByRole("tab", { name: "Security" }).click();
  await dialog.getByText("Email", { exact: true }).first().click();
  await expect(email).toHaveValue(originalEmail);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("pricing navigation requires an explicit discard of settings drafts", async ({
  page,
  baseURL,
}) => {
  test.skip(
    !baseURL || !["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname),
    "Local synthetic user only",
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/dashboard");
  await dismissPreviewConsent(page);
  const settings = page
    .locator('[data-slot="sidebar-content"]')
    .getByRole("button", { name: "Settings", exact: true });
  await settings.click();
  const dialog = page.getByRole("dialog");
  const name = dialog.locator("#user-edit-name");
  const original = await name.inputValue();
  await name.fill("Unsaved test name");
  await dialog.getByRole("tab", { name: "Billing" }).click();
  await dialog.getByRole("link", { name: "Pricing", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(dialog.getByRole("alert")).toContainText(
    "Discard unsaved changes?",
  );
  await dialog.getByRole("button", { name: "Keep editing" }).click();
  await dialog.getByRole("tab", { name: "General" }).click();
  await expect(name).toHaveValue("Unsaved test name");
  await dialog.getByRole("tab", { name: "Billing" }).click();
  await dialog.getByRole("link", { name: "Pricing", exact: true }).click();
  await expect(
    dialog.getByRole("button", { name: "Discard", exact: true }),
  ).toBeEnabled();
  await dialog.getByRole("button", { name: "Discard", exact: true }).click();
  await expect(page).toHaveURL(/\/pricing$/);
  await page.goBack();
  await settings.click();
  await expect(name).toHaveValue(original);
});
