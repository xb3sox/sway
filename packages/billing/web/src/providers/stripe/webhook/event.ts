import { stripe } from "../sdk";

import type { Stripe } from "stripe";

export const constructEvent = (data: {
  payload: string;
  sig: string;
  secret: string;
}): Stripe.Event => {
  return stripe().webhooks.constructEvent(data.payload, data.sig, data.secret);
};

const CHECK_INTERVAL_MS = 10_000;
let checkedAt = 0;

const getEventId = (payload: string) => {
  const { id } = JSON.parse(payload) as { id?: unknown };
  return typeof id === "string" && /^evt_\w{1,64}$/.test(id) ? id : null;
};

/**
 * Did Stripe really create this event? Tells a wrong webhook secret from a
 * request that Stripe never sent. Asked now and then only.
 */
export const isOwnEvent = async (payload: string) => {
  try {
    const id = getEventId(payload);
    if (!id || Date.now() - checkedAt < CHECK_INTERVAL_MS) return false;

    checkedAt = Date.now();
    await stripe().events.retrieve(id, undefined, {
      timeout: 5_000,
      maxNetworkRetries: 0,
    });
    return true;
  } catch {
    return false;
  }
};
