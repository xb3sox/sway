import { HttpStatusCode } from "@workspace/shared/constants";
import { logger } from "@workspace/shared/logger";
import { HttpException } from "@workspace/shared/utils";

import { checkoutStatusChangeHandler } from "../checkout";
import { env } from "../env";
import { chargeRevokeHandler, isChargeback } from "../refund";
import { subscriptionStatusChangeHandler } from "../subscription";
import { STRIPE_SIGNATURE_HEADER } from "./constants";
import { constructEvent, isOwnEvent } from "./event";

import type { WebhookCallbacks } from "../../types";
import type { Stripe } from "stripe";

/** For the alert: Stripe sent this event, so our webhook secret is wrong. */
const secretMismatch = () =>
  Object.assign(new Error("Stripe webhook secret is wrong"), {
    code: "webhook_secret_mismatch",
  });

export const webhookHandler = async (
  req: Request,
  callbacks?: WebhookCallbacks,
): Promise<Response> => {
  const body = await req.text();
  const sig = req.headers.get(STRIPE_SIGNATURE_HEADER);

  if (!sig) {
    throw new HttpException(HttpStatusCode.BAD_REQUEST, {
      code: "billing:error.webhook.signatureNotFound",
    });
  }

  let event: Stripe.Event;
  try {
    event = constructEvent({
      payload: body,
      sig,
      secret: env.STRIPE_WEBHOOK_SECRET,
    });
  } catch {
    throw new HttpException(HttpStatusCode.BAD_REQUEST, {
      code: "billing:error.webhook.signatureInvalid",
      cause: (await isOwnEvent(body)) ? secretMismatch() : undefined,
    });
  }

  logger.info(`🔔  Webhook received: ${event.type}`);
  await callbacks?.onEvent?.(event);

  switch (event.type) {
    case "customer.subscription.created":
      await callbacks?.onSubscriptionCreated?.(event.data.object.id);
      await subscriptionStatusChangeHandler({
        id: event.data.object.id,
        customerId: event.data.object.customer as string,
      });
      break;
    case "customer.subscription.updated":
      await callbacks?.onSubscriptionUpdated?.(event.data.object.id);
      await subscriptionStatusChangeHandler({
        id: event.data.object.id,
        customerId: event.data.object.customer as string,
      });
      break;
    case "customer.subscription.deleted":
      await callbacks?.onSubscriptionDeleted?.(event.data.object.id);
      await subscriptionStatusChangeHandler({
        id: event.data.object.id,
        customerId: event.data.object.customer as string,
      });
      break;
    case "checkout.session.completed":
      await callbacks?.onCheckoutSessionCompleted?.(event.data.object.id);
      await checkoutStatusChangeHandler(event.data.object);
      break;
    case "charge.refunded":
      await chargeRevokeHandler(event.data.object, { reason: "refund" });
      break;
    // An inquiry (warning_*) that escalates arrives as updated/funds_withdrawn.
    case "charge.dispute.created":
    case "charge.dispute.updated":
    case "charge.dispute.funds_withdrawn":
      if (isChargeback(event.data.object)) {
        await chargeRevokeHandler(event.data.object.charge, {
          reason: "dispute",
        });
      }
      break;
  }

  return new Response(JSON.stringify({ received: true }), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
    },
  });
};
