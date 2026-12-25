import {
  BillingModel,
  BillingPlan,
  RecurringInterval,
  SubscriptionStatus,
  MobileStore,
  BillingType,
} from "../types";
import { FEATURES } from "./features";
import {
  PREMIUM_PRICE_IDS,
  REGIONAL_PREMIUM_PRICE_IDS,
  RETIRED_PREMIUM_PRICE_IDS,
} from "./prices";

import type { BillingConfig } from "./schema";

/**
 * YOVLO Plus free trial, in days, per billing interval. The one source for
 * checkout, the pricing FAQ and the extension panel: change it here only.
 */
export const PREMIUM_TRIAL_DAYS = {
  [RecurringInterval.MONTH]: 7,
  [RecurringInterval.YEAR]: 14,
} as const;

/**
 * YOVLO Cloud drafts each account gets once, without a plan (DECISIONS.md,
 * 2026-12-16). The one source for the server, the panel and the texts.
 */
export const FREE_CLOUD_DRAFTS = 20;

/*
 * The starter's web demo price ids belong to TurboStarter's own Stripe
 * account: YOVLO never sold them, so they are gone. Store products (mobile)
 * and rotated-out YOVLO prices stay as hidden variants, so anyone who paid
 * under them keeps Premium; hidden variants are never offered.
 */
/**
 * What `billingConfigSchema` fills in for a priced variant. The config is a
 * typed literal, not `billingConfigSchema.parse(...)`: the schema would put
 * zod in every page that shows a price. `config.test.ts` checks the literal
 * still parses to itself.
 */
const PRICED = { custom: false, currency: "usd", hidden: false } as const;

export const config: BillingConfig = {
  plans: [
    {
      id: BillingPlan.FREE,
      name: "plan.free.name",
      description: "plan.free.description",
      badge: null,
      features: Object.values(FEATURES[BillingPlan.FREE]),
      variants: [
        {
          ...PRICED,
          id: "free-recurring-flat-month",
          cost: 0,
          type: BillingType.FLAT,
          model: BillingModel.RECURRING,
          interval: RecurringInterval.MONTH,
        },
        {
          ...PRICED,
          id: "free-recurring-flat-year",
          cost: 0,
          type: BillingType.FLAT,
          model: BillingModel.RECURRING,
          interval: RecurringInterval.YEAR,
        },
      ],
    },
    {
      id: BillingPlan.PREMIUM,
      name: "plan.premium.name",
      description: "plan.premium.description",
      badge: "plan.premium.badge",
      features: Object.values(FEATURES[BillingPlan.PREMIUM]),
      variants: [
        /* WEB: price ids from env (see prices.ts) */
        webVariant(RecurringInterval.MONTH, PREMIUM_PRICE_IDS.month, 999),
        webVariant(RecurringInterval.YEAR, PREMIUM_PRICE_IDS.year, 5_999),

        /* WEB regional: never listed; the server swaps them in by country. */
        ...regionalVariant(
          RecurringInterval.MONTH,
          REGIONAL_PREMIUM_PRICE_IDS.month,
          499,
        ),
        ...regionalVariant(
          RecurringInterval.YEAR,
          REGIONAL_PREMIUM_PRICE_IDS.year,
          2_999,
        ),

        /* MOBILE: store product ids */
        {
          ...PRICED,
          id: "core_premium_recurring_month_flat",
          cost: 999,
          type: BillingType.FLAT,
          model: BillingModel.RECURRING,
          interval: RecurringInterval.MONTH,
          trialDays: PREMIUM_TRIAL_DAYS[RecurringInterval.MONTH],
          hidden: true,
        },
        {
          ...PRICED,
          id: "core_premium_recurring_year_flat",
          cost: 5_999,
          type: BillingType.FLAT,
          model: BillingModel.RECURRING,
          interval: RecurringInterval.YEAR,
          trialDays: PREMIUM_TRIAL_DAYS[RecurringInterval.YEAR],
          hidden: true,
        },
        {
          ...PRICED,
          id: "core_premium_one_time_flat",
          cost: 19_900,
          type: BillingType.FLAT,
          model: BillingModel.ONE_TIME,
          hidden: true,
        },

        /* Rotated-out web prices: still Premium for those paying on them. */
        ...RETIRED_PREMIUM_PRICE_IDS.map((id: string) => ({
          ...PRICED,
          id,
          cost: 0,
          type: BillingType.FLAT,
          model: BillingModel.RECURRING,
          interval: RecurringInterval.MONTH,
          hidden: true,
        })),
      ],
    },
  ],
  discounts: [],
};

/** A Premium web offer: checkout with its price id, or "Contact us" if unset. */
function webVariant(
  interval: keyof typeof PREMIUM_TRIAL_DAYS,
  id: string | undefined,
  cost: number,
) {
  const base = { model: BillingModel.RECURRING, interval };
  return id
    ? {
        ...PRICED,
        ...base,
        id,
        cost,
        trialDays: PREMIUM_TRIAL_DAYS[interval],
        type: BillingType.FLAT,
      }
    : {
        // No trialDays: an unpriced offer must not start a checkout.
        ...base,
        id: `premium-${interval}-unpriced`,
        type: BillingType.FLAT,
        custom: true as const,
        hidden: false,
        label: "common:contactUs",
        href: "/contact",
      };
}

/** A regional Premium web price, hidden from the list; none if unset. */
function regionalVariant(
  interval: keyof typeof PREMIUM_TRIAL_DAYS,
  id: string | undefined,
  cost: number,
) {
  return id
    ? [
        {
          ...PRICED,
          id,
          cost,
          type: BillingType.FLAT,
          model: BillingModel.RECURRING,
          interval,
          trialDays: PREMIUM_TRIAL_DAYS[interval],
          hidden: true,
        },
      ]
    : [];
}

export * from "./features";
export * from "./prices";
export * from "./regions";
export type {
  BillingConfig,
  BillingConfigDiscount,
  BillingConfigPlan,
  BillingConfigTier,
  BillingConfigVariant,
} from "./schema";

export const ACTIVE_SUBSCRIPTION_STATUSES = [
  SubscriptionStatus.ACTIVE,
  SubscriptionStatus.TRIALING,
];

export const MOBILE_STORE_LINKS = {
  [MobileStore.APP_STORE]: "https://apps.apple.com/account/subscriptions",
  [MobileStore.PLAY_STORE]:
    "https://play.google.com/store/account/subscriptions",
} as const satisfies Record<MobileStore, string>;
