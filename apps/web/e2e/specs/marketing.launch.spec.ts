import { expect, test } from "@playwright/test";

import { dismissPreviewConsent } from "../helpers/preview-consent";
import { isPlusOnSale, premiumPriceId, storeUrl } from "../launch";

import type { Page } from "@playwright/test";

const WAITLIST = 'a[href$="/waitlist"]';

const open = async (page: Page, path: string, baseURL?: string) => {
  await page
    .context()
    .addCookies([
      { name: "locale", value: "en", url: baseURL ?? "http://localhost:3000" },
    ]);
  await page.goto(path);
  await dismissPreviewConsent(page);
};

test.describe("main buttons", () => {
  test("lead to the waitlist until a store link is set", async ({
    page,
    baseURL,
  }) => {
    await open(page, "/", baseURL);
    const header = page.locator("header");

    if (storeUrl) {
      for (const id of ["#hero", "#banner"]) {
        const install = page
          .locator(id)
          .getByRole("link", { name: "Add to Chrome" });
        expect(await install.getAttribute("href")).toContain(storeUrl);
      }
      await expect(
        header.getByRole("link", { name: "Start for free" }),
      ).toHaveAttribute("href", "/auth/login");
      await expect(page.locator(WAITLIST)).toHaveCount(0);
      return;
    }

    for (const scope of [
      header,
      page.locator("#hero"),
      page.locator("#banner"),
    ])
      await expect(
        scope.getByRole("link", { name: "Join the waitlist" }),
      ).toHaveAttribute("href", "/waitlist");
    await expect(
      page.getByRole("link", { name: /start for free|add to chrome/i }),
    ).toHaveCount(0);
    // Testers who already have an account still find the way in.
    await expect(
      page.locator("footer").getByRole("link", { name: "Sign in" }),
    ).toHaveAttribute("href", "/auth/login");

    await header.getByRole("link", { name: "Join the waitlist" }).click();
    await expect(page).toHaveURL(/\/waitlist$/);
    await expect(page.getByRole("textbox", { name: /email/i })).toBeVisible();
  });

  test("the FAQ names the paid AI only while Plus is on sale", async ({
    page,
    baseURL,
  }) => {
    await open(page, "/", baseURL);
    const faq = page.locator("#faq");
    await faq.getByText("Which AI does it use?").click();
    await expect(faq.getByText(/The one you set up/)).toBeVisible();
    await expect(faq.getByText(/YOVLO Cloud AI/)).toHaveCount(
      isPlusOnSale ? 1 : 0,
    );
  });

  test("match in the phone menu", async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, "/", baseURL);
    const menu = page.getByRole("dialog");
    // A click before hydration does nothing: try until the menu opens.
    await expect(async () => {
      await page.getByRole("button", { name: /open menu/i }).click();
      await expect(menu).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
    await expect(
      menu.getByRole("link", {
        name: storeUrl ? "Start for free" : "Join the waitlist",
      }),
    ).toHaveAttribute("href", storeUrl ? "/auth/login" : "/waitlist");
  });
});

test.describe("pricing", () => {
  test("offers Plus only while it is on sale", async ({ page, baseURL }) => {
    test.skip(!premiumPriceId, "Needs a price id, or Plus has no price");
    await open(page, "/pricing", baseURL);
    const pricing = page.locator("#pricing");
    // The price stays visible either way.
    await expect(pricing.getByText("$9.99")).toBeVisible();

    const offers = pricing.getByRole("button", {
      name: /subscribe|trial|try free/i,
    });
    const later = pricing.getByText("Coming later", { exact: true });
    if (isPlusOnSale) {
      await expect(
        pricing.getByRole("button", { name: "Subscribe now" }),
      ).toBeVisible();
      await expect(
        pricing.getByRole("button", { name: "Try free for 7 days" }),
      ).toBeVisible();
      await expect(later).toHaveCount(0);
    } else {
      await expect(later).toBeVisible();
      await expect(offers).toHaveCount(0);
      await expect(pricing.getByText(/trial|try free|upgrade/i)).toHaveCount(0);
    }

    await expect(
      pricing.getByRole("link", {
        name: storeUrl ? "Start for free" : "Join the waitlist",
      }),
    ).toHaveAttribute("href", storeUrl ? "/auth/login" : "/waitlist");
  });

  test("tells search engines the same", async ({ page, baseURL }) => {
    test.skip(!premiumPriceId, "Needs a price id, or Plus has no price");
    await open(page, "/pricing", baseURL);
    const data = await page
      .locator('script[type="application/ld+json"]')
      .first()
      .textContent();
    expect(data).toContain('"price":"0.00"');
    expect(data?.includes('"price":"9.99"')).toBe(isPlusOnSale);
  });
});
