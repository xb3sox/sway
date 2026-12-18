import {
  config,
  PREMIUM_PRICE_IDS,
  REGIONAL_PREMIUM_PRICE_IDS,
  isRegionalCountry,
} from "../config";

const INTERVALS = ["month", "year"] as const;

/** The full and regional ids of the Premium web price `variantId` belongs to. */
const findPricePair = (variantId: string) => {
  for (const interval of INTERVALS) {
    const full = PREMIUM_PRICE_IDS[interval];
    const regional = REGIONAL_PREMIUM_PRICE_IDS[interval];
    if (full && regional && (variantId === full || variantId === regional)) {
      return { full, regional };
    }
  }
  return null;
};

/** Whether `variantId` is a regional price (paired with a full price or not). */
const isRegionalPriceId = (variantId: string) =>
  INTERVALS.some(
    (interval) => REGIONAL_PREMIUM_PRICE_IDS[interval] === variantId,
  );

/**
 * Whether a regional price can be shown: at least one interval has both its
 * full and its regional id. False → the pricing page needs no region lookup.
 */
export const hasRegionalPrices = () =>
  INTERVALS.some(
    (interval) =>
      !!PREMIUM_PRICE_IDS[interval] && !!REGIONAL_PREMIUM_PRICE_IDS[interval],
  );

/**
 * The Premium web price a visitor from `country` pays for `variantId`.
 * The server decides, never the client: a regional id from outside
 * REGIONAL_PRICE_COUNTRIES goes back to the full price, and a full-price id
 * from inside goes to the regional one. Other ids pass through unchanged.
 * `null`: a regional id whose full price is unset. It is not on sale (the
 * page shows "Contact us"), so checkout must refuse it for every country.
 */
export const resolveVariantIdForCountry = (
  variantId: string,
  country: string | null | undefined,
) => {
  const pair = findPricePair(variantId);
  if (!pair) return isRegionalPriceId(variantId) ? null : variantId;
  return isRegionalCountry(country) ? pair.regional : pair.full;
};

/**
 * For display only: the plans with each full Premium web price replaced by
 * its regional one. Checkout still resolves the price on the server.
 */
export const toRegionalPlans = <
  TPlan extends { variants: readonly { id: string }[] },
>(
  plans: TPlan[],
) =>
  plans.map((plan) => ({
    ...plan,
    variants: plan.variants.map((variant) => {
      const regionalId = findPricePair(variant.id)?.regional;
      return (
        config.plans
          .flatMap((p) => p.variants)
          .find((v) => regionalId && v.id === regionalId) ?? variant
      );
    }),
  }));
