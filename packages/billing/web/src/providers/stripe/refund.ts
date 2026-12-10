import { PaymentStatus } from "@workspace/billing";
import {
  getCustomerByExternalId,
  upsertOrder,
} from "@workspace/billing/server";
import { logger } from "@workspace/shared/logger";

import { BillingProvider } from "../types";
import { stripe } from "./sdk";
import { subscriptionStatusChangeHandler } from "./subscription";

import type { Stripe } from "stripe";

const CANCELED_STATUSES = new Set<Stripe.Subscription.Status>([
  "canceled",
  "incomplete_expired",
]);

/** Disputes the merchant won (or Stripe prevented) keep access. */
const KEPT_DISPUTE_STATUSES = new Set<Stripe.Dispute.Status>([
  "won",
  "prevented",
]);

const idOf = (value: string | { id: string } | null) =>
  typeof value === "string" ? value : (value?.id ?? null);

/** Subscriptions whose invoice this payment intent paid. */
const getSubscriptionIds = async (paymentIntent: string) => {
  const { data } = await stripe().invoicePayments.list({
    payment: { type: "payment_intent", payment_intent: paymentIntent },
    expand: ["data.invoice"],
  });

  return data
    .map((payment) =>
      typeof payment.invoice === "string" || payment.invoice.deleted
        ? null
        : idOf(
            payment.invoice.parent?.subscription_details?.subscription ?? null,
          ),
    )
    .filter((id): id is string => !!id);
};

const revokeSubscription = async (id: string, customerId: string) => {
  const subscription = await stripe().subscriptions.retrieve(id);

  if (!CANCELED_STATUSES.has(subscription.status)) {
    await stripe().subscriptions.cancel(id);
  }

  await subscriptionStatusChangeHandler({ id, customerId });
};

const revokeOrders = async (paymentIntent: string, customerId: string) => {
  const { data } = await stripe().checkout.sessions.list({
    payment_intent: paymentIntent,
    expand: ["data.line_items"],
  });
  const sessions = data.filter((session) => session.mode === "payment");

  for (const session of sessions) {
    const variantId = session.line_items?.data[0]?.price?.id;

    if (!variantId) {
      continue;
    }

    await upsertOrder({
      customerId,
      externalId: session.id,
      status: PaymentStatus.FAILED,
      variantId,
      store: BillingProvider.STRIPE,
    });
  }
};

/**
 * Dispute inquiries (`warning_*`) are questions, not chargebacks: no revoke.
 */
export const isChargeback = (dispute: Stripe.Dispute) =>
  !dispute.status.startsWith("warning_") &&
  !KEPT_DISPUTE_STATUSES.has(dispute.status);

/**
 * Refunded, or under a real chargeback: the charge no longer pays for
 * anything. `charge.disputed` is also true for inquiries, so the disputes
 * themselves decide.
 */
export const isChargeReversed = async (charge: Stripe.Charge) => {
  if (charge.refunded) return true;
  if (!charge.disputed) return false;

  const { data } = await stripe().disputes.list({ charge: charge.id });
  return data.some(isChargeback);
};

/**
 * A fully refunded or disputed charge revokes what it paid for: the
 * subscription is canceled in Stripe (so it neither bills nor grants again)
 * and a one-time order is stored as failed. Partial refunds keep access.
 */
export const chargeRevokeHandler = async (
  charge: Stripe.Charge | string,
  { reason }: { reason: "refund" | "dispute" },
) => {
  const data =
    typeof charge === "string"
      ? await stripe().charges.retrieve(charge)
      : charge;

  if (reason === "refund" && !data.refunded) {
    logger.info(`Partial refund on ${data.id}: access kept`);
    return;
  }

  const paymentIntent = idOf(data.payment_intent);
  const customerId = idOf(data.customer);
  const customer = customerId
    ? await getCustomerByExternalId(customerId)
    : null;

  // Not ours (or unmapped): touch nothing in Stripe and do not make it retry.
  if (!paymentIntent || !customerId || !customer) {
    logger.warn(`Cannot map ${reason} on ${data.id} to a purchase`);
    return;
  }

  for (const id of await getSubscriptionIds(paymentIntent)) {
    await revokeSubscription(id, customerId);
  }

  await revokeOrders(paymentIntent, customer.id);

  logger.info(`⛔ Access revoked after ${reason} on charge ${data.id}`);
};
