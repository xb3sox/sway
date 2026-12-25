/**
 * Web price ids for YOVLO Premium, from the billing provider (Stripe test
 * or live). Public: the pricing page needs them to start a checkout.
 * Unset → `undefined`: the offer shows "Contact us" instead of a checkout
 * that the provider would reject.
 */
export const PREMIUM_PRICE_IDS = {
  month: priceId(process.env.NEXT_PUBLIC_BILLING_PREMIUM_MONTHLY_PRICE_ID),
  year: priceId(process.env.NEXT_PUBLIC_BILLING_PREMIUM_YEARLY_PRICE_ID),
} as const;

/**
 * Whether YOVLO Plus can be bought. Off unless the variable is exactly "on",
 * so a missing or mistyped value never opens sales. Next.js inlines it at
 * build time for browser and server alike, so the site and the API agree.
 * Not for the extension's bundle: the panel asks `GET /api/yovlo/cloud`.
 */
export const isPlusOnSale = () =>
  process.env.NEXT_PUBLIC_BILLING_PLUS_ON_SALE === "on";

/**
 * Web price ids for the regional Premium price (REGIONAL_PRICE_COUNTRIES).
 * Unset → no regional offer: every country pays PREMIUM_PRICE_IDS.
 */
export const REGIONAL_PREMIUM_PRICE_IDS = {
  month: priceId(
    process.env.NEXT_PUBLIC_BILLING_PREMIUM_REGIONAL_MONTHLY_PRICE_ID,
  ),
  year: priceId(
    process.env.NEXT_PUBLIC_BILLING_PREMIUM_REGIONAL_YEARLY_PRICE_ID,
  ),
} as const;

const INTERVALS = ["month", "year"] as const;

/**
 * Whether `variantId` is a Premium web price (full or regional) while the
 * regional prices cover only some of the intervals on sale. A regional
 * visitor then sees regional and full prices side by side, so no saving
 * between them can be shown.
 */
export const isRegionalPriceSetPartial = (variantId: string) =>
  INTERVALS.some(
    (interval) =>
      PREMIUM_PRICE_IDS[interval] === variantId ||
      REGIONAL_PREMIUM_PRICE_IDS[interval] === variantId,
  ) &&
  INTERVALS.some((interval) => !!REGIONAL_PREMIUM_PRICE_IDS[interval]) &&
  INTERVALS.some(
    (interval) =>
      !!PREMIUM_PRICE_IDS[interval] !== !!REGIONAL_PREMIUM_PRICE_IDS[interval],
  );

/**
 * Whether a new customer can buy this price: a full price, or the regional
 * one of a full price. Retired, hidden and unknown prices are not for sale;
 * whoever pays one already keeps it.
 */
export const isPriceOnSale = (id: string) =>
  INTERVALS.some(
    (interval) =>
      !!PREMIUM_PRICE_IDS[interval] &&
      (PREMIUM_PRICE_IDS[interval] === id ||
        REGIONAL_PREMIUM_PRICE_IDS[interval] === id),
  );

/**
 * Web price ids YOVLO sold before a price change (comma-separated). Kept
 * hidden so subscribers paying on an old price keep Premium.
 */
export const RETIRED_PREMIUM_PRICE_IDS = (
  process.env.NEXT_PUBLIC_BILLING_PREMIUM_RETIRED_PRICE_IDS ?? ""
)
  .split(",")
  .map((id: string) => id.trim())
  .filter(Boolean);

function priceId(value: string | undefined) {
  return value?.trim() || undefined;
}
