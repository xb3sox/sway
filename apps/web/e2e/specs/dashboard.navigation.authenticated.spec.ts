import { expect, test } from "@playwright/test";

import { dismissPreviewConsent } from "../helpers/preview-consent";

test("approved dashboard navigation and settings dialog preserves direct routes", async ({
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
  const nav = page.locator('[data-slot="sidebar-content"]');
  const settings = nav.getByRole("button", { name: "Settings", exact: true });
  await expect(settings).toBeVisible();
  await settings.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(dialog.getByRole("tab", { name: "General" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(dialog.locator("#user-edit-name")).toBeVisible();
  await page.screenshot({
    animations: "disabled",
    path: testInfo.outputPath("general-dialog.png"),
  });
  await dialog.getByRole("tab", { name: "Security" }).click();
  await expect(
    dialog.getByText("Active Sessions", { exact: true }).first(),
  ).toBeVisible();
  await page.screenshot({
    animations: "disabled",
    path: testInfo.outputPath("security-summary.png"),
  });
  await dialog.getByText("Active Sessions", { exact: true }).first().click();
  const browserLabel = testInfo.project.name.startsWith("firefox")
    ? /Firefox/
    : testInfo.project.name.startsWith("safari")
      ? /Safari/
      : /Chrome/;
  await expect(
    dialog.getByText(browserLabel).filter({ visible: true }).first(),
  ).toBeVisible();
  await page.screenshot({
    animations: "disabled",
    path: testInfo.outputPath("security-dialog.png"),
  });
  await dialog.getByRole("tab", { name: "Billing" }).click();
  await expect(
    dialog.getByRole("link", { name: "Pricing", exact: true }),
  ).toHaveAttribute("href", "/pricing");
  await page.screenshot({
    animations: "disabled",
    path: testInfo.outputPath("billing-dialog.png"),
  });
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(settings).toBeFocused();
  for (const [name, url] of [
    ["General", "/dashboard/settings"],
    ["Security", "/dashboard/settings/security"],
    ["Billing", "/dashboard/settings/billing"],
  ] as const) {
    await page.goto(url);
    const links = page.getByRole("navigation", {
      name: "Settings",
      exact: true,
    });
    await expect(
      links.getByRole("link", { name, exact: true }),
    ).toHaveAttribute("aria-current", "page");
    await expect(dialog).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
    ).toBe(false);
  }
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/dashboard");
  await dismissPreviewConsent(page);
  await page
    .locator('[data-slot="personal-mobile-nav"]')
    .getByRole("button", { name: "Settings", exact: true })
    .click();
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("#user-edit-name")).toBeVisible();
  await expect
    .poll(async () =>
      Math.abs(
        Math.round((await dialog.boundingBox())?.width ?? 0) -
          (await page.evaluate(() => document.documentElement.clientWidth)),
      ),
    )
    .toBeLessThanOrEqual(1);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
  await page.screenshot({
    animations: "disabled",
    path: testInfo.outputPath("mobile-general.png"),
  });
  await dialog.getByRole("tab", { name: "Security" }).click();
  await page.screenshot({
    animations: "disabled",
    path: testInfo.outputPath("mobile-security.png"),
  });
  await dialog.getByRole("tab", { name: "General" }).click();
  await dialog.getByRole("combobox").click();
  await page.getByRole("option", { name: "العربية" }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  if (!(await dialog.isVisible())) {
    await page
      .locator('[data-slot="personal-mobile-nav"]')
      .getByRole("button")
      .click();
  }
  await expect(dialog).toBeVisible();
  await page.screenshot({
    animations: "disabled",
    path: testInfo.outputPath("mobile-ar-dialog.png"),
  });
  await page.keyboard.press("Escape");
  await page
    .context()
    .addCookies([{ name: "locale", value: "en", url: baseURL! }]);
});
