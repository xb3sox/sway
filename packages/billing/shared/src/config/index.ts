import {
  BillingModel,
  BillingPlan,
  RecurringInterval,
  SubscriptionStatus,
  MobileStore,
  BillingType,
} from "../types";
import { FEATURES } from "./features";
import { PREMIUM_PRICE_IDS } from "./prices";
import { billingConfigSchema } from "./schema";

import type { BillingConfig } from "./schema";

export const config = billingConfigSchema.parse({
  plans: [
    {
      id: BillingPlan.FREE,
      name: "plan.free.name",
      description: "plan.free.description",
      features: Object.values(FEATURES[BillingPlan.FREE]),
      variants: [
        {
          id: "free-recurring-flat-month",
          cost: 0,
          type: BillingType.FLAT,
          model: BillingModel.RECURRING,
          interval: RecurringInterval.MONTH,
        },
        {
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
        {
          id: PREMIUM_PRICE_IDS.month,
          cost: 1_900,
          type: BillingType.FLAT,
          model: BillingModel.RECURRING,
          interval: RecurringInterval.MONTH,
          trialDays: 7,
        },
        {
          id: PREMIUM_PRICE_IDS.year,
          cost: 8_900,
          type: BillingType.FLAT,
          model: BillingModel.RECURRING,
          interval: RecurringInterval.YEAR,
          trialDays: 14,
        },

        /* MOBILE: store product ids */
        {
          id: "core_premium_recurring_month_flat",
          cost: 1_900,
          type: BillingType.FLAT,
          model: BillingModel.RECURRING,
          interval: RecurringInterval.MONTH,
          trialDays: 7,
          hidden: true,
        },
        {
          id: "core_premium_recurring_year_flat",
          cost: 8_900,
          type: BillingType.FLAT,
          model: BillingModel.RECURRING,
          interval: RecurringInterval.YEAR,
          trialDays: 14,
          hidden: true,
        },
      ],
    },
  ],
}) satisfies BillingConfig;

export * from "./features";
export * from "./schema";

export const ACTIVE_SUBSCRIPTION_STATUSES = [
  SubscriptionStatus.ACTIVE,
  SubscriptionStatus.TRIALING,
];

export const MOBILE_STORE_LINKS = {
  [MobileStore.APP_STORE]: "https://apps.apple.com/account/subscriptions",
  [MobileStore.PLAY_STORE]:
    "https://play.google.com/store/account/subscriptions",
} as const satisfies Record<MobileStore, string>;
