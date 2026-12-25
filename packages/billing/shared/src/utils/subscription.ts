import dayjs from "dayjs";

import { ACTIVE_SUBSCRIPTION_STATUSES } from "../config";
import { SubscriptionStatus } from "../types";

export const getBillingPeriod = <
  Subscription extends {
    status: SubscriptionStatus;
    periodStartsAt: Date;
    periodEndsAt: Date;
    trialStartsAt?: Date | null;
    trialEndsAt?: Date | null;
  },
>(
  subscription: Subscription,
) => {
  const now = dayjs();

  const { startsAt, endsAt } =
    subscription.status === SubscriptionStatus.TRIALING
      ? {
          startsAt: subscription.trialStartsAt,
          endsAt: subscription.trialEndsAt,
        }
      : {
          startsAt: subscription.periodStartsAt,
          endsAt: subscription.periodEndsAt,
        };

  const total = dayjs(endsAt).diff(dayjs(startsAt), "millisecond");
  const elapsed = now.diff(dayjs(startsAt), "millisecond");
  const progress = Math.max(
    0,
    Math.min(100, Math.round((elapsed / total) * 100)),
  );

  const daysRemaining = Math.max(0, dayjs(endsAt).diff(now, "day"));

  return {
    startsAt,
    endsAt,
    progress,
    daysRemaining,
    trial: subscription.status === SubscriptionStatus.TRIALING,
  };
};

export const isSubscriptionActive = <
  Subscription extends {
    status: SubscriptionStatus;
  },
>(
  subscription: Subscription,
) => {
  return ACTIVE_SUBSCRIPTION_STATUSES.includes(subscription.status);
};

/**
 * Whether the provider can still take money for it, or start again: anything
 * but the two final statuses. An unfinished first payment (incomplete) counts
 * too, unlike in `hasOpenSubscription`: it can still be paid for 23 hours.
 * https://docs.stripe.com/api/subscriptions/object#subscription_object-status
 */
export const canStillCharge = ({ status }: { status: SubscriptionStatus }) =>
  status !== SubscriptionStatus.CANCELED &&
  status !== SubscriptionStatus.INCOMPLETE_EXPIRED;

/** Whether this customer had their one free trial, on any plan or store. */
export const hasUsedTrial = (
  customers:
    | { subscriptions: { trialStartsAt?: Date | null }[] }[]
    | null
    | undefined,
) =>
  !!customers?.some(({ subscriptions }) =>
    subscriptions.some(({ trialStartsAt }) => !!trialStartsAt),
  );

/**
 * Whether a subscription still needs its owner: paid for, or waiting for a
 * payment (past due, unpaid, or paused when a trial ended without a card).
 * An ended one, or a first payment never completed, does not count.
 */
export const hasOpenSubscription = (
  customers?: { subscriptions?: { status: SubscriptionStatus }[] }[],
) =>
  !!customers?.some((customer) =>
    customer.subscriptions?.some(({ status }) => OPEN_STATUSES.has(status)),
  );

/**
 * Whether they had a paid plan and it is over. A first payment never completed
 * is not one, and neither is an old plan next to one that is still open.
 */
export const hasEndedSubscription = (
  customers?: { subscriptions?: { status: SubscriptionStatus }[] }[],
) =>
  !hasOpenSubscription(customers) &&
  !!customers?.some((customer) =>
    customer.subscriptions?.some(
      ({ status }) => status === SubscriptionStatus.CANCELED,
    ),
  );

const OPEN_STATUSES = new Set<SubscriptionStatus>([
  SubscriptionStatus.ACTIVE,
  SubscriptionStatus.TRIALING,
  SubscriptionStatus.PAST_DUE,
  SubscriptionStatus.UNPAID,
  SubscriptionStatus.PAUSED,
]);
