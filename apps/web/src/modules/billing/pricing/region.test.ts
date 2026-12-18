import { describe, expect, it } from "vitest";

import { getPricingRegion, PricingRegion } from "./region";

const lookup = { hasRegionalPrices: true, isPending: false, isError: false };

describe("pricing page region", () => {
  it("shows full prices at once when no regional price is on sale", () => {
    expect(
      getPricingRegion({
        ...lookup,
        hasRegionalPrices: false,
        isPending: true,
      }),
    ).toBe(PricingRegion.FULL);
  });

  it("shows no price until the region is known", () => {
    expect(getPricingRegion({ ...lookup, isPending: true })).toBe(
      PricingRegion.PENDING,
    );
  });

  it("shows the price the region gets", () => {
    expect(getPricingRegion({ ...lookup, regional: true })).toBe(
      PricingRegion.REGIONAL,
    );
    expect(getPricingRegion({ ...lookup, regional: false })).toBe(
      PricingRegion.FULL,
    );
  });

  it("falls back to full prices when the lookup fails", () => {
    expect(getPricingRegion({ ...lookup, isError: true })).toBe(
      PricingRegion.FULL,
    );
    // A failed refetch keeps the old answer: it is no longer trusted.
    expect(getPricingRegion({ ...lookup, isError: true, regional: true })).toBe(
      PricingRegion.FULL,
    );
  });
});
