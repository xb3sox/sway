import { beforeEach, describe, expect, it, vi } from "vitest";

type Call = (...args: unknown[]) => Promise<unknown>;

/* Stripe is never called: the SDK and customer lookup are mocked. */
const mocks = vi.hoisted(() => ({
  create: vi.fn<Call>(),
  promotionCodes: vi.fn<Call>(),
  referenceExists: vi.fn<Call>(),
  closeCheckouts: vi.fn<Call>(),
}));

vi.mock("../env", () => ({
  env: { STRIPE_SECRET_KEY: "sk", STRIPE_WEBHOOK_SECRET: "whsec" },
}));
vi.mock("../sdk", () => ({
  stripe: () => ({
    checkout: { sessions: { create: mocks.create } },
    promotionCodes: { list: mocks.promotionCodes },
  }),
}));
vi.mock("../customer", () => ({
  createOrRetrieveCustomer: () =>
    Promise.resolve({ stripeCustomer: { id: "cus_1" } }),
}));
vi.mock("../live", () => ({
  closeCheckouts: mocks.closeCheckouts,
  keepNewestCheckout: () => Promise.resolve("cs_1"),
  listSubscriptions: () => Promise.resolve([]),
}));
vi.mock("@workspace/billing/server", () => ({
  getCustomerByExternalId: vi.fn<Call>(),
  getCustomersWithPurchasesByReferenceId: () => Promise.resolve([]),
  getOrganizationBillableSeatsCount: vi.fn<Call>(),
  referenceExists: mocks.referenceExists,
  upsertOrder: vi.fn<Call>(),
  upsertSubscription: vi.fn<Call>(),
}));
vi.spyOn(console, "error").mockImplementation(() => undefined);

const { checkout } = await import("../checkout");

const payload = (variantId: string, code?: string) => ({
  user: { id: "u1", email: "a@b.co" },
  referenceId: "u1",
  variant: { id: variantId },
  ...(code ? { discount: { code } } : {}),
  redirect: { success: "https://x/ok", cancel: "https://x/no" },
});

describe("stripe checkout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.create.mockResolvedValue({ id: "cs_1", url: "https://stripe/cs" });
    mocks.referenceExists.mockResolvedValue(true);
    mocks.promotionCodes.mockResolvedValue({ data: [{ id: "promo_1" }] });
  });

  it("starts a one-time checkout with a discount", async () => {
    const result = await checkout(
      payload("core_premium_one_time_flat", "SAVE"),
    );
    expect(result).toEqual({ url: "https://stripe/cs" });
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: "payment",
        customer: "cus_1",
        line_items: [{ price: "core_premium_one_time_flat", quantity: 1 }],
        discounts: [{ promotion_code: "promo_1" }],
      }),
    );
  });

  it("starts a subscription checkout with its trial", async () => {
    await checkout(payload("core_premium_recurring_month_flat"));
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: "subscription",
        subscription_data: { trial_period_days: 7 },
      }),
    );
  });

  it("collects tax and tax ids with Stripe Tax", async () => {
    await checkout(payload("core_premium_recurring_month_flat"));
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        automatic_tax: { enabled: true },
        tax_id_collection: { enabled: true },
        customer_update: { address: "auto", name: "auto" },
      }),
    );
  });

  it("closes the page again when the account went meanwhile", async () => {
    mocks.referenceExists.mockResolvedValue(false);
    await expect(
      checkout(payload("core_premium_recurring_month_flat")),
    ).rejects.toMatchObject({ status: 500 });
    expect(mocks.closeCheckouts).toHaveBeenCalledWith("cus_1");
  });

  it("refuses an unknown price", async () => {
    await expect(checkout(payload("nope"))).rejects.toMatchObject({
      status: 500,
    });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("fails cleanly when Stripe errors", async () => {
    mocks.create.mockRejectedValue(new Error("stripe down"));
    await expect(
      checkout(payload("core_premium_one_time_flat")),
    ).rejects.toMatchObject({ status: 500 });
  });
});
