import { expect, test } from "@playwright/test";

import { LoginPage } from "../pages/login.page";

const [seedName, seedHost] = (process.env.SEED_EMAIL ?? "me@example.com").split(
  "@",
);

/** The sidebar once switched to its phone layout mid-hydration (React #418). */
test("admin pages hydrate without React errors on a phone", async ({
  page,
  baseURL,
}) => {
  test.skip(
    !baseURL || !["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname),
    "Local synthetic admin only",
  );
  const login = new LoginPage(page);
  await login.goto();
  await login.signIn(
    `${seedName}+admin@${seedHost}`,
    process.env.SEED_PASSWORD ?? "Pa$$w0rd",
  );
  await page.waitForURL(/\/dashboard/);
  // Let the dashboard finish: Safari reports a request cut off by leaving the
  // page as an error, and that is not an admin page's fault.
  await page.waitForLoadState("networkidle");
  await page.setViewportSize({ width: 390, height: 844 });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  for (const path of ["/admin", "/admin/users", "/admin/organizations"]) {
    await page.goto(path, { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
  expect(errors).toEqual([]);
});
