import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BillingModel, BillingPlan, BillingType } from "../types";

const PRICE_ENV = [
  "NEXT_PUBLIC_BILLING_PREMIUM_MONTHLY_PRICE_ID",
  "NEXT_PUBLIC_BILLING_PREMIUM_YEARLY_PRICE_ID",
  "NEXT_PUBLIC_BILLING_PREMIUM_REGIONAL_MONTHLY_PRICE_ID",
  "NEXT_PUBLIC_BILLING_PREMIUM_REGIONAL_YEARLY_PRICE_ID",
  "NEXT_PUBLIC_BILLING_PREMIUM_RETIRED_PRICE_IDS",
] as const;

// turbo.json passes these into the test task: start every test without them.
beforeEach(() => {
  for (const name of PRICE_ENV) vi.stubEnv(name, "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("YOVLO billing config", () => {
  it("is a valid config with every schema default filled in", async () => {
    const { config } = await import(".");
    const { billingConfigSchema } = await import("./schema");
    expect(billingConfigSchema.parse(config)).toEqual(config);
  });

  it("stays valid with web and regional prices set", async () => {
    vi.stubEnv("NEXT_PUBLIC_BILLING_PREMIUM_MONTHLY_PRICE_ID", "price_m");
    vi.stubEnv("NEXT_PUBLIC_BILLING_PREMIUM_YEARLY_PRICE_ID", "price_y");
    vi.stubEnv("NEXT_PUBLIC_BILLING_PREMIUM_REGIONAL_MONTHLY_PRICE_ID", "r_m");
    vi.stubEnv("NEXT_PUBLIC_BILLING_PREMIUM_REGIONAL_YEARLY_PRICE_ID", "r_y");
    vi.stubEnv("NEXT_PUBLIC_BILLING_PREMIUM_RETIRED_PRICE_IDS", "old_1");
    const { config } = await import(".");
    const { billingConfigSchema } = await import("./schema");
    expect(billingConfigSchema.parse(config)).toEqual(config);
  });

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
    expect(premium?.features).toContain("YOVLO_CLOUD_AI");
    expect(free?.features).not.toContain("YOVLO_CLOUD_AI");
  });

  it("offers flat monthly and yearly prices only", async () => {
    const { getFilteredPlans } = await import("../utils");
    for (const plan of getFilteredPlans({ hidden: false }))
      for (const variant of plan.variants) {
        expect(variant.type).toBe(BillingType.FLAT);
        expect(variant.model).toBe(BillingModel.RECURRING);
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

  it("uses one trial length: 7 days monthly, 14 yearly", async () => {
    vi.stubEnv("NEXT_PUBLIC_BILLING_PREMIUM_MONTHLY_PRICE_ID", "price_m");
    vi.stubEnv("NEXT_PUBLIC_BILLING_PREMIUM_YEARLY_PRICE_ID", "price_y");
    const { config, PREMIUM_TRIAL_DAYS } = await import(".");
    expect(PREMIUM_TRIAL_DAYS).toEqual({ month: 7, year: 14 });
    const trials = (config.plans[1]?.variants ?? []).flatMap((variant) =>
      "trialDays" in variant && variant.trialDays && "interval" in variant
        ? [[variant.interval, variant.trialDays]]
        : [],
    );
    expect(trials).toEqual([
      ["month", 7],
      ["year", 14],
      ["month", 7],
      ["year", 14],
    ]);
  });

  it("gives the regional prices the same trials", async () => {
    vi.stubEnv("NEXT_PUBLIC_BILLING_PREMIUM_MONTHLY_PRICE_ID", "price_m");
    vi.stubEnv("NEXT_PUBLIC_BILLING_PREMIUM_YEARLY_PRICE_ID", "price_y");
    vi.stubEnv(
      "NEXT_PUBLIC_BILLING_PREMIUM_REGIONAL_MONTHLY_PRICE_ID",
      "price_rm",
    );
    vi.stubEnv(
      "NEXT_PUBLIC_BILLING_PREMIUM_REGIONAL_YEARLY_PRICE_ID",
      "price_ry",
    );
    const { config } = await import(".");
    const trials = (config.plans[1]?.variants ?? []).flatMap((variant) =>
      "trialDays" in variant && variant.trialDays
        ? [[variant.id, variant.trialDays]]
        : [],
    );
    expect(trials).toEqual(
      expect.arrayContaining([
        ["price_rm", 7],
        ["price_ry", 14],
      ]),
    );
    expect(trials).toHaveLength(6);
  });

  it("shows Contact us, not a checkout, when a price id is unset", async () => {
    vi.stubEnv("NEXT_PUBLIC_BILLING_PREMIUM_MONTHLY_PRICE_ID", "");
    vi.stubEnv("NEXT_PUBLIC_BILLING_PREMIUM_YEARLY_PRICE_ID", "price_y");
    const { config } = await import(".");
    const [month, year] = config.plans[1]?.variants ?? [];
    expect(month).toMatchObject({ custom: true, href: "/contact" });
    expect(month).not.toHaveProperty("trialDays");
    expect(year).toMatchObject({ id: "price_y", custom: false });
  });

  it("keeps paid-for hidden ids on Premium, never offered", async () => {
    vi.stubEnv(
      "NEXT_PUBLIC_BILLING_PREMIUM_RETIRED_PRICE_IDS",
      "price_old, price_older",
    );
    const { findPlanByVariantId, getFilteredPlans } = await import("../utils");
    for (const id of ["price_old", "price_older", "core_premium_one_time_flat"])
      expect(findPlanByVariantId(id).plan?.id).toBe(BillingPlan.PREMIUM);
    const offered = getFilteredPlans({ hidden: false }).flatMap((plan) =>
      plan.variants.map((variant) => variant.id),
    );
    expect(offered).not.toContain("price_old");
    expect(offered).not.toContain("core_premium_one_time_flat");
  });
});

describe("isPlusOnSale", () => {
  it.each([undefined, "", "off", "true", "1", "ON", " on"])(
    "is off for %j",
    async (value) => {
      vi.stubEnv("NEXT_PUBLIC_BILLING_PLUS_ON_SALE", value);
      const { isPlusOnSale } = await import(".");
      expect(isPlusOnSale()).toBe(false);
    },
  );

  it("is on only for the exact word", async () => {
    vi.stubEnv("NEXT_PUBLIC_BILLING_PLUS_ON_SALE", "on");
    const { isPlusOnSale } = await import(".");
    expect(isPlusOnSale()).toBe(true);
  });
});
