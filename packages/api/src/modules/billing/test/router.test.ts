import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { HttpException } from "@workspace/shared/utils";

const USER = { id: "user-1" };

interface CheckoutInput {
  user: { id: string };
  variant: { id: string };
}

const mocks = vi.hoisted(() => ({
  checkout: vi.fn<(input: CheckoutInput) => Promise<{ url: string }>>(),
  getBillingPortal: vi.fn<() => Promise<{ url: string }>>(),
  webWebhook: vi.fn<() => Promise<Response>>(),
  mobileWebhook: vi.fn<() => Promise<Response>>(),
}));

vi.mock("../../../middleware", () => ({
  enforceAuth: async (
    c: { set: (key: string, value: unknown) => void },
    next: () => Promise<void>,
  ) => {
    c.set("user", USER);
    await next();
  },
  enforceOrganizationPermission: () => () => {
    throw new Error("not the user's own reference");
  },
  // The real `validate` only adds localized messages on top of zValidator.
  validate: zValidator,
}));

// No billing provider is ever reached: every server entry is a stub.
vi.mock("@workspace/billing-web/server", () => ({
  provider: "stripe",
  checkout: mocks.checkout,
  getBillingPortal: mocks.getBillingPortal,
  getUsage: vi.fn<() => Promise<never>>(),
  webhookHandler: mocks.webWebhook,
}));

vi.mock("@workspace/billing-mobile/server", () => ({
  provider: "revenuecat",
  webhookHandler: mocks.mobileWebhook,
}));

vi.mock("@workspace/billing/server", () => ({
  getCustomersByReferenceId: vi.fn<() => Promise<never[]>>(),
  getCustomersWithPurchasesByReferenceId: vi.fn<() => Promise<never[]>>(),
}));

const PLUS_ON_SALE = "NEXT_PUBLIC_BILLING_PLUS_ON_SALE";

vi.stubEnv(PLUS_ON_SALE, "on");
vi.stubEnv("NEXT_PUBLIC_BILLING_PREMIUM_MONTHLY_PRICE_ID", "price_m");
vi.stubEnv("NEXT_PUBLIC_BILLING_PREMIUM_YEARLY_PRICE_ID", "price_y");
vi.stubEnv("NEXT_PUBLIC_BILLING_PREMIUM_REGIONAL_MONTHLY_PRICE_ID", "price_rm");
vi.stubEnv("NEXT_PUBLIC_BILLING_PREMIUM_REGIONAL_YEARLY_PRICE_ID", "price_ry");
vi.stubEnv("NEXT_PUBLIC_BILLING_PREMIUM_RETIRED_PRICE_IDS", "price_old");

const { billingRouter } = await import("../router");
const { findPlanByVariantId } = await import("@workspace/billing");

const app = new Hono()
  .route("/billing", billingRouter)
  .onError((error, c) =>
    error instanceof HttpException
      ? c.json({ code: error.code }, error.status as 403)
      : c.json({ code: undefined }, 500),
  );

const COUNTRY_HEADER = "x-vercel-ip-country";

const checkout = (variantId: string, country?: string) =>
  app.request("/billing/checkout", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(country ? { [COUNTRY_HEADER]: country } : {}),
    },
    body: JSON.stringify({
      variant: { id: variantId },
      referenceId: USER.id,
      redirect: {
        success: "https://example.com/success",
        cancel: "https://example.com/cancel",
      },
    }),
  });

const chargedVariantId = () => mocks.checkout.mock.calls[0]?.[0].variant.id;

describe("billing router: regional price", () => {
  beforeEach(() => {
    mocks.checkout
      .mockReset()
      .mockResolvedValue({ url: "https://example.com/pay" });
  });

  it("gives a regional country the regional price for a full-price id", async () => {
    expect((await checkout("price_m", "BR")).status).toBe(200);
    expect(mocks.checkout).toHaveBeenCalledTimes(1);
    expect(chargedVariantId()).toBe("price_rm");
    expect(mocks.checkout.mock.calls[0]?.[0].user).toEqual(USER);
  });

  it("gives the yearly regional price too", async () => {
    await checkout("price_y", "eg");
    expect(chargedVariantId()).toBe("price_ry");
  });

  it("moves a regional id from a full-price country back to the full price", async () => {
    expect((await checkout("price_rm", "US")).status).toBe(200);
    expect(chargedVariantId()).toBe("price_m");
  });

  it("charges the full price when the country header is missing", async () => {
    expect((await checkout("price_rm")).status).toBe(200);
    expect(chargedVariantId()).toBe("price_m");
  });

  it("keeps a full-price id at the full price without a header", async () => {
    await checkout("price_y");
    expect(chargedVariantId()).toBe("price_y");
  });

  it.each(["price_old", "core_premium_recurring_month_flat", "free", "nope"])(
    "refuses %s, which is not on sale",
    async (id) => {
      const response = await checkout(id, "BR");
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({
        code: "billing:error.variantNotFound",
      });
      expect(mocks.checkout).not.toHaveBeenCalled();
    },
  );

  it("keeps the plan of people who pay a retired price", () => {
    expect(findPlanByVariantId("price_old").plan?.id).toBe("premium");
  });

  it("tells the pricing page the region and forbids caching it", async () => {
    const regional = await app.request("/billing/region", {
      headers: { [COUNTRY_HEADER]: "BR" },
    });
    expect(await regional.json()).toEqual({ regional: true });
    expect(regional.headers.get("Cache-Control")).toBe("no-store");

    const full = await app.request("/billing/region");
    expect(await full.json()).toEqual({ regional: false });
    expect(full.headers.get("Cache-Control")).toBe("no-store");
  });
});

describe("billing router: Plus not on sale", () => {
  beforeEach(() => {
    mocks.checkout
      .mockReset()
      .mockResolvedValue({ url: "https://example.com/pay" });
    mocks.getBillingPortal
      .mockReset()
      .mockResolvedValue({ url: "https://example.com/portal" });
    mocks.webWebhook.mockReset().mockResolvedValue(new Response("ok"));
    mocks.mobileWebhook.mockReset().mockResolvedValue(new Response("ok"));
  });
  afterEach(() => {
    vi.stubEnv(PLUS_ON_SALE, "on");
  });

  // Only the exact word opens sales: a typo or an empty value stays closed.
  it.each([undefined, "", "off", "true", "1", "ON"])(
    "refuses a new checkout when the switch is %j",
    async (value) => {
      vi.stubEnv(PLUS_ON_SALE, value);
      const response = await checkout("price_m");
      expect(response.status).toBe(403);
      expect(await response.json()).toEqual({
        code: "billing:error.plusNotOnSale",
      });
      expect(mocks.checkout).not.toHaveBeenCalled();
    },
  );

  it("still opens the billing portal for people who already pay", async () => {
    vi.stubEnv(PLUS_ON_SALE, undefined);
    const response = await app.request(
      `/billing/portal?referenceId=${USER.id}&redirectUrl=${encodeURIComponent("https://example.com/back")}`,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      url: "https://example.com/portal",
    });
  });

  it("still handles both providers' webhooks", async () => {
    vi.stubEnv(PLUS_ON_SALE, undefined);
    for (const provider of ["stripe", "revenuecat"]) {
      const response = await app.request(`/billing/webhook/${provider}`, {
        method: "POST",
        body: "{}",
      });
      expect(response.status).toBe(200);
    }
    expect(mocks.webWebhook).toHaveBeenCalledTimes(1);
    expect(mocks.mobileWebhook).toHaveBeenCalledTimes(1);
  });
});

describe("billing router: regional price without its full price", () => {
  beforeEach(() => {
    mocks.checkout
      .mockReset()
      .mockResolvedValue({ url: "https://example.com/pay" });
  });

  it("refuses the checkout for every country", async () => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_BILLING_PREMIUM_MONTHLY_PRICE_ID", "");
    const { billingRouter: router } = await import("../router");
    // Same module graph as the router, so `instanceof` holds.
    const { HttpException: FreshException } =
      await import("@workspace/shared/utils");
    const unpaired = new Hono()
      .route("/billing", router)
      .onError((error, c) =>
        c.json(
          { code: error instanceof FreshException ? error.code : undefined },
          error instanceof FreshException && error.status === 404 ? 404 : 500,
        ),
      );

    for (const country of ["BR", "US", undefined]) {
      const response = await unpaired.request("/billing/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(country ? { [COUNTRY_HEADER]: country } : {}),
        },
        body: JSON.stringify({
          variant: { id: "price_rm" },
          referenceId: USER.id,
          redirect: {
            success: "https://example.com/success",
            cancel: "https://example.com/cancel",
          },
        }),
      });
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({
        code: "billing:error.variantNotFound",
      });
    }
    expect(mocks.checkout).not.toHaveBeenCalled();
  });
});
