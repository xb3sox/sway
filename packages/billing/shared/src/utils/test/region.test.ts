import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

interface PriceEnv {
  month?: string;
  year?: string;
  regionalMonth?: string;
  regionalYear?: string;
}

const loadWith = async ({
  month = "price_m",
  year = "price_y",
  regionalMonth = "price_rm",
  regionalYear = "price_ry",
}: PriceEnv = {}) => {
  vi.stubEnv("NEXT_PUBLIC_BILLING_PREMIUM_MONTHLY_PRICE_ID", month);
  vi.stubEnv("NEXT_PUBLIC_BILLING_PREMIUM_YEARLY_PRICE_ID", year);
  vi.stubEnv(
    "NEXT_PUBLIC_BILLING_PREMIUM_REGIONAL_MONTHLY_PRICE_ID",
    regionalMonth,
  );
  vi.stubEnv(
    "NEXT_PUBLIC_BILLING_PREMIUM_REGIONAL_YEARLY_PRICE_ID",
    regionalYear,
  );
  return await import("../..");
};

const load = (regional = true) =>
  loadWith(regional ? {} : { regionalMonth: "", regionalYear: "" });

describe("regional Premium price", () => {
  it("pins the 41 countries from DECISIONS.md", async () => {
    const { REGIONAL_PRICE_COUNTRIES } = await load();
    expect([...REGIONAL_PRICE_COUNTRIES].sort()).toEqual([
      "AL",
      "AM",
      "AR",
      "BA",
      "BD",
      "BO",
      "BR",
      "CO",
      "DO",
      "DZ",
      "EC",
      "EG",
      "GE",
      "GH",
      "GT",
      "ID",
      "IN",
      "IQ",
      "JO",
      "KE",
      "KZ",
      "LB",
      "LK",
      "MA",
      "MD",
      "MK",
      "MX",
      "MY",
      "NG",
      "NP",
      "PE",
      "PH",
      "PK",
      "PY",
      "RS",
      "TH",
      "TN",
      "TR",
      "UA",
      "VN",
      "ZA",
    ]);
  });

  it("never gives the regional price outside the list", async () => {
    const { resolveVariantIdForCountry } = await load();
    expect(resolveVariantIdForCountry("price_rm", "US")).toBe("price_m");
    expect(resolveVariantIdForCountry("price_ry", "DE")).toBe("price_y");
    expect(resolveVariantIdForCountry("price_rm", null)).toBe("price_m");
    expect(resolveVariantIdForCountry("price_rm", "CN")).toBe("price_m");
  });

  it("gives the regional price inside the list", async () => {
    const { resolveVariantIdForCountry } = await load();
    expect(resolveVariantIdForCountry("price_m", "BR")).toBe("price_rm");
    expect(resolveVariantIdForCountry("price_y", "in")).toBe("price_ry");
    expect(resolveVariantIdForCountry("price_rm", "EG")).toBe("price_rm");
  });

  it("leaves other ids, and unset regional prices, alone", async () => {
    const { resolveVariantIdForCountry } = await load(false);
    expect(resolveVariantIdForCountry("price_m", "BR")).toBe("price_m");
    expect(resolveVariantIdForCountry("core_premium_one_time_flat", "BR")).toBe(
      "core_premium_one_time_flat",
    );
  });

  it("keeps regional subscribers on Premium, never listed", async () => {
    const { findPlanByVariantId, getFilteredPlans } = await load();
    expect(findPlanByVariantId("price_rm").plan?.id).toBe("premium");
    const offered = getFilteredPlans({ hidden: false }).flatMap((plan) =>
      plan.variants.map((variant) => variant.id),
    );
    expect(offered).not.toContain("price_rm");
    expect(offered).not.toContain("price_ry");
  });

  it("shows the regional price for display", async () => {
    const { toRegionalPlans, getFilteredPlans } = await load();
    const shown = toRegionalPlans(getFilteredPlans({ hidden: false }));
    const premium = shown.find((plan) => plan.id === "premium");
    expect(premium?.variants.map((v) => [v.id, "cost" in v && v.cost])).toEqual(
      [
        ["price_rm", 499],
        ["price_ry", 2999],
      ],
    );
  });

  it("discounts a regional price against regional prices only", async () => {
    const { calculateRecurringDiscount, toRegionalPlans, getFilteredPlans } =
      await load();
    const [monthly, yearly] =
      toRegionalPlans(getFilteredPlans({ hidden: false })).find(
        (plan) => plan.id === "premium",
      )?.variants ?? [];

    // No strike-through from the full $9.99 on the monthly card.
    expect(monthly && calculateRecurringDiscount(monthly)).toBeNull();

    // Yearly: against 12 x the regional monthly, not 12 x the full one.
    const discount = yearly && calculateRecurringDiscount(yearly);
    expect(discount?.original).toMatchObject({ id: "price_rm", cost: 5988 });
    expect(discount?.percentage).toBe(49);
  });

  it("keeps the full-price discount away from regional prices", async () => {
    const { calculateRecurringDiscount, findVariantById } = await load();
    const monthly = findVariantById("price_m");
    const yearly = findVariantById("price_y");

    expect(monthly && calculateRecurringDiscount(monthly)).toBeNull();
    const discount = yearly && calculateRecurringDiscount(yearly);
    expect(discount?.original).toMatchObject({ id: "price_m", cost: 11988 });
    expect(discount?.percentage).toBe(49);
  });

  it("refuses a regional id whose full price is unset, for any country", async () => {
    const { resolveVariantIdForCountry, findPlanByVariantId } = await loadWith({
      month: "",
    });
    expect(resolveVariantIdForCountry("price_rm", "BR")).toBeNull();
    expect(resolveVariantIdForCountry("price_rm", "US")).toBeNull();
    expect(resolveVariantIdForCountry("price_rm", null)).toBeNull();
    // The paired interval still works.
    expect(resolveVariantIdForCountry("price_y", "BR")).toBe("price_ry");
    expect(resolveVariantIdForCountry("price_ry", "US")).toBe("price_y");
    // A subscriber already on the unpaired price keeps Premium.
    expect(findPlanByVariantId("price_rm").plan?.id).toBe("premium");
  });

  it("shows no yearly saving when only one regional price is set", async () => {
    const { calculateRecurringDiscount, findVariantById } = await loadWith({
      regionalYear: "",
    });
    // A regional visitor sees $4.99/month beside the full $59.99/year:
    // 12 x $4.99 is less, so $119.88 must not be struck through.
    for (const id of ["price_rm", "price_m", "price_y"]) {
      const variant = findVariantById(id);
      expect(variant).toBeDefined();
      expect(variant && calculateRecurringDiscount(variant)).toBeNull();
    }
  });

  it("knows whether any regional price can be shown", async () => {
    expect((await load()).hasRegionalPrices()).toBe(true);
    vi.resetModules();
    expect((await load(false)).hasRegionalPrices()).toBe(false);
    vi.resetModules();
    // Unpaired: nothing to swap in, so no region lookup is needed.
    expect(
      (await loadWith({ month: "", regionalYear: "" })).hasRegionalPrices(),
    ).toBe(false);
  });
});
