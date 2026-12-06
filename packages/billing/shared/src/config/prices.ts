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
