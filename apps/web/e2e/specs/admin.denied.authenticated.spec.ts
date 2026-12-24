import { expect, test } from "@playwright/test";

test("a normal user is sent from admin pages to the dashboard, without an error", async ({
  page,
}) => {
  const failed: string[] = [];
  page.on("response", (r) => {
    if (r.request().isNavigationRequest() && r.status() >= 400)
      failed.push(`${r.status()} ${r.url()}`);
  });
  for (const path of [
    "/admin",
    "/admin/users",
    "/admin/organizations",
    "/admin/customers",
    "/admin/users/someone",
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/dashboard$/);
  }
  expect(failed).toEqual([]);
});
