import { expect, test } from "@playwright/test";

import type { Locator, Page } from "@playwright/test";

/**
 * The public site shows YOVLO pages only (#73). The waitlist is checked in
 * marketing.launch.spec.ts: it is the main button until a store link is set.
 */
const DEMO_ROUTE = /\/blog(\/|$)/;

const hrefs = (scope: Locator) =>
  scope
    .locator("a[href]")
    .evaluateAll((links) => links.map((a) => a.getAttribute("href") ?? ""));

const openHome = async (page: Page, baseURL = "http://localhost:3000") => {
  await page
    .context()
    .addCookies([{ name: "locale", value: "en", url: baseURL }]);
  await page.goto("/");
};

test.describe("marketing navigation", () => {
  test("header and footer link only YOVLO pages", async ({ page, baseURL }) => {
    await openHome(page, baseURL);

    const header = await hrefs(page.locator("header"));
    expect(header).toEqual(expect.arrayContaining(["/pricing", "/contact"]));
    expect(header.filter((href) => DEMO_ROUTE.test(href))).toEqual([]);

    const footer = await hrefs(page.locator("footer"));
    expect(footer).toEqual(
      expect.arrayContaining([
        "/pricing",
        "/contact",
        "/legal/privacy-policy",
        "/legal/terms-and-conditions",
      ]),
    );
    expect(footer.filter((href) => DEMO_ROUTE.test(href))).toEqual([]);
    expect(footer.some((href) => href.includes("turbostarter"))).toBe(false);
  });

  test("FAQ pricing link reaches pricing", async ({ page, baseURL }) => {
    await openHome(page, baseURL);
    const link = page
      .locator("#faq")
      .getByRole("link", { name: "See pricing" });
    await expect(link).toHaveAttribute("href", "/pricing");
    await link.click();
    await expect(page).toHaveURL(/\/pricing$/);
  });

  test("mobile menu shows Contact once", async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await openHome(page, baseURL);
    const menu = page.getByRole("dialog");
    // The trigger is server-rendered: a click before hydration does nothing,
    // so click again until the menu opens.
    await expect(async () => {
      await page.getByRole("button", { name: /open menu/i }).click();
      await expect(menu).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
    const links = await hrefs(menu);
    expect(links.filter((href) => href === "/contact")).toHaveLength(1);
    expect(links.filter((href) => DEMO_ROUTE.test(href))).toEqual([]);
  });
});
