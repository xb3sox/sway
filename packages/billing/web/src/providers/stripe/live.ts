import dayjs from "dayjs";
import { Stripe } from "stripe";

import { toSubscriptionStatus } from "./mappers/to-billing-status";
import { stripe } from "./sdk";

import type { LiveSubscription } from "../types";

/*
 * What Stripe says now. Our database only knows what a webhook has delivered,
 * and nothing about a payment page that is still open.
 */

/** A customer Stripe does not have can owe nothing. */
const isMissing = (error: unknown) =>
  error instanceof Stripe.errors.StripeError &&
  error.code === "resource_missing";

const collect = async <T>(list: AsyncIterable<T>) => {
  const all: T[] = [];
  try {
    for await (const item of list) all.push(item);
  } catch (error) {
    if (!isMissing(error)) throw error;
  }
  return all;
};

/** Ends one payment page. One that was just paid or ended is fine too. */
const closeCheckout = async (id: string) => {
  try {
    await stripe().checkout.sessions.expire(id);
  } catch (error) {
    const { status } = await stripe().checkout.sessions.retrieve(id);
    if (status === "open") throw error;
  }
};

const listOpenCheckouts = async (customerId: string) => {
  const sessions = await collect(
    stripe().checkout.sessions.list({
      customer: customerId,
      status: "open",
      limit: 100,
    }),
  );
  return sessions.filter(({ mode }) => mode === "subscription");
};

/**
 * Ends every open subscription payment page, so that none can be paid later.
 * Stripe also cancels the unfinished subscription such a page started.
 */
export const closeCheckouts = async (customerId: string) => {
  for (const { id } of await listOpenCheckouts(customerId)) {
    await closeCheckout(id);
  }
};

/**
 * Ends every open page but the newest. Everyone who asks at the same time
 * agrees which one that is. Returns its id.
 */
export const keepNewestCheckout = async (customerId: string) => {
  const [newest, ...older] = (await listOpenCheckouts(customerId)).sort(
    (a, b) => b.created - a.created || (a.id < b.id ? 1 : -1),
  );
  for (const { id } of older) await closeCheckout(id);
  return newest?.id;
};

/** Every subscription the customer ever had, ended ones too. */
export const listSubscriptions = async (
  customerId: string,
): Promise<LiveSubscription[]> => {
  const subscriptions = await collect(
    stripe().subscriptions.list({
      customer: customerId,
      status: "all",
      limit: 100,
    }),
  );
  return subscriptions.map((subscription) => ({
    externalId: subscription.id,
    status: toSubscriptionStatus(subscription.status),
    trialStartsAt: subscription.trial_start
      ? dayjs.unix(subscription.trial_start).toDate()
      : null,
  }));
};

export const cancelSubscription = async (id: string) => {
  await stripe().subscriptions.cancel(id);
};
