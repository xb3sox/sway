/**
 * Web price ids for YOVLO Premium, from the billing provider (Stripe test
 * or live). Public: the pricing page needs them to start a checkout.
 * Unset → a placeholder id, so pricing renders but checkout fails loudly.
 */
export const PREMIUM_PRICE_IDS = {
  month: priceId(
    process.env.NEXT_PUBLIC_BILLING_PREMIUM_MONTHLY_PRICE_ID,
    "yovlo-premium-monthly",
  ),
  year: priceId(
    process.env.NEXT_PUBLIC_BILLING_PREMIUM_YEARLY_PRICE_ID,
    "yovlo-premium-yearly",
  ),
} as const;

function priceId(value: string | undefined, fallback: string) {
  return value?.trim() || fallback;
}
