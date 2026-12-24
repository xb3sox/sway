import { expect, test } from "@playwright/test";

import { dismissPreviewConsent } from "../helpers/preview-consent";
import { isPlusOnSale, premiumPriceId } from "../launch";

import type { Page } from "@playwright/test";

const DAY = 24 * 60 * 60 * 1_000;

/** The billing answer of someone who pays for Plus. Nothing real is charged. */
const mockSubscriber = async (page: Page, status: "active" | "past_due") => {
  const now = new Date().toISOString();
  const dates = { createdAt: now, updatedAt: now };
  await page.route("**/api/billing/summary*", (route) =>
    route.fulfill({
      json: [
        {
          id: "customer-1",
          referenceId: "user-1",
          externalId: "cus_e2e",
          provider: "stripe",
          ...dates,
          orders: [],
          subscriptions: [
            {
              id: "subscription-1",
              customerId: "customer-1",
              externalId: "sub_e2e",
              variantId: premiumPriceId,
              status,
              store: "stripe",
              periodStartsAt: now,
              periodEndsAt: new Date(Date.now() + 30 * DAY).toISOString(),
              trialStartsAt: null,
              trialEndsAt: null,
              ...dates,
            },
          ],
        },
      ],
    }),
  );
};

test("the server refuses a checkout while Plus is not on sale", async ({
  page,
  baseURL,
}) => {
  // On sale, this request would reach the payment provider: never send it.
  test.skip(isPlusOnSale, "Only before Plus goes on sale");
  const session = await page.request.get("/api/auth/get-session");
  const { user } = (await session.json()) as { user: { id: string } };
  const response = await page.request.post("/api/billing/checkout", {
    headers: { origin: baseURL ?? "" },
    data: {
      variant: { id: premiumPriceId || "price_e2e_month" },
      referenceId: user.id,
      redirect: {
        success: `${baseURL}/dashboard`,
        cancel: `${baseURL}/pricing`,
      },
    },
  });
  expect(response.status()).toBe(403);
  expect(await response.json()).toMatchObject({
    code: "billing:error.plusNotOnSale",
    message: "YOVLO Plus is not on sale yet.",
  });
});

test("the billing page offers an upgrade only while Plus is on sale", async ({
  page,
}) => {
  await page.goto("/dashboard/settings/billing");
  await dismissPreviewConsent(page);
  const main = page.getByRole("main");
  await expect(
    main.getByRole("link", { name: "Pricing", exact: true }),
  ).toBeVisible();
  await expect(main.getByText("Upgrade", { exact: true })).toHaveCount(
    isPlusOnSale ? 1 : 0,
  );
  await expect(main.getByText("Coming later", { exact: true })).toHaveCount(
    isPlusOnSale ? 0 : 1,
  );
  // docs/BRAND.md, "The peach rule": nothing waits on this page.
  const peach = await page.evaluate(() => {
    const probe = document.createElement("i");
    probe.style.color = "var(--draft)";
    document.body.append(probe);
    const { color } = getComputedStyle(probe);
    probe.remove();
    return [...document.querySelectorAll("main, main *")]
      .filter((element) => {
        const style = getComputedStyle(element);
        return style.backgroundColor === color || style.color === color;
      })
      .map((element) => element.outerHTML.slice(0, 120));
  });
  expect(peach).toEqual([]);
});

for (const status of ["active", "past_due"] as const) {
  test(`someone whose plan is ${status} can manage it either way`, async ({
    page,
  }) => {
    test.skip(!premiumPriceId, "Needs a price id to know the plan");
    await mockSubscriber(page, status);
    let portalRequests = 0;
    await page.route("**/api/billing/portal*", (route) => {
      portalRequests += 1;
      return route.fulfill({ json: { url: "/pricing?portal=opened" } });
    });
    await page.goto("/pricing");
    await dismissPreviewConsent(page);

    const pricing = page.locator("#pricing");
    const manage = pricing.getByRole("button", { name: "Manage", exact: true });
    await expect(manage).toBeEnabled();
    await expect(
      pricing.getByRole("button", { name: /subscribe now|days trial/i }),
    ).toHaveCount(0);
    await expect(pricing.getByText("Coming later")).toHaveCount(0);

    await manage.click();
    await expect(page).toHaveURL(/portal=opened/);
    expect(portalRequests).toBe(1);
  });
}
