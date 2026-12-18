export const PricingRegion = {
  /** The region is not known yet: show no price. */
  PENDING: "pending",
  REGIONAL: "regional",
  FULL: "full",
} as const;

export type PricingRegion = (typeof PricingRegion)[keyof typeof PricingRegion];

interface RegionLookup {
  /** A regional price is on sale at all (billing config). */
  readonly hasRegionalPrices: boolean;
  /** No answer yet (first load, retries included). */
  readonly isPending: boolean;
  /** The last lookup failed, even if an older answer is still cached. */
  readonly isError: boolean;
  readonly regional?: boolean;
}

/**
 * Which prices the pricing page shows. Checkout picks the price on the
 * server, so the page must never show less than checkout charges:
 * - no answer yet → no price (skeleton), never a guess;
 * - lookup failed → full prices. A regional visitor then sees more than
 *   checkout charges (Stripe shows the real amount before paying); the
 *   other way round would be the lie.
 */
export const getPricingRegion = ({
  hasRegionalPrices,
  isPending,
  isError,
  regional,
}: RegionLookup): PricingRegion => {
  if (!hasRegionalPrices || isError) return PricingRegion.FULL;
  if (isPending) return PricingRegion.PENDING;
  return regional ? PricingRegion.REGIONAL : PricingRegion.FULL;
};
