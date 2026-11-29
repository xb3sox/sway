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

function priceId(value: string | undefined) {
  return value?.trim() || undefined;
}
