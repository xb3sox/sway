import { afterEach, describe, expect, it, vi } from "vitest";

import { BillingPlan, BillingType } from "../types";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("YOVLO billing config", () => {
  it("sells Free and Premium only", async () => {
    const { config } = await import(".");
    expect(config.plans.map((plan) => plan.id)).toEqual([
      BillingPlan.FREE,
      BillingPlan.PREMIUM,
    ]);
    expect(config.discounts).toEqual([]);
  });

  it("lists YOVLO's features, with Cloud AI on Premium only", async () => {
    const { config } = await import(".");
    const [free, premium] = config.plans;
    expect(free?.features).toEqual(["OWN_AI", "ON_DEVICE", "SYNC"]);
    expect(premium?.features).toContain("SWAY_CLOUD_AI");
    expect(free?.features).not.toContain("SWAY_CLOUD_AI");
  });

  it("offers flat monthly and yearly prices only", async () => {
    const { config } = await import(".");
    for (const plan of config.plans)
      for (const variant of plan.variants) {
        expect(variant.type).toBe(BillingType.FLAT);
        expect("interval" in variant && variant.interval).toMatch(
          /^(month|year)$/,
        );
      }
  });

  it("reads the web Premium price ids from env", async () => {
    vi.stubEnv("NEXT_PUBLIC_BILLING_PREMIUM_MONTHLY_PRICE_ID", "price_m");
    vi.stubEnv("NEXT_PUBLIC_BILLING_PREMIUM_YEARLY_PRICE_ID", " price_y ");
    const { config } = await import(".");
    const ids = config.plans[1]?.variants.map((variant) => variant.id);
    expect(ids).toEqual(expect.arrayContaining(["price_m", "price_y"]));
  });

  it("falls back to placeholder ids when env is unset", async () => {
    vi.stubEnv("NEXT_PUBLIC_BILLING_PREMIUM_MONTHLY_PRICE_ID", "");
    const { PREMIUM_PRICE_IDS } = await import("./prices");
    expect(PREMIUM_PRICE_IDS.month).toBe("yovlo-premium-monthly");
  });
});
