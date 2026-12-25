import { canStillCharge } from "@workspace/billing";
import * as web from "@workspace/billing-web/server";
import {
  getCustomersByReferenceId,
  getCustomersWithPurchasesByReferenceId,
} from "@workspace/billing/server";
import { reportFailure } from "@workspace/monitoring-web/server";
import { logger } from "@workspace/shared/logger";

/**
 * Whether anyone can still be charged for this account or organization. Ask
 * before it goes. No open payment page is left afterwards. Throws when the
 * payment provider does not answer: then nothing may be deleted.
 */
export const hasChargeableSubscription = async (referenceId: string) => {
  const customers = await getCustomersWithPurchasesByReferenceId(referenceId);

  if (customers.some((customer) => customer.subscriptions.some(canStillCharge)))
    return true;

  for (const { provider, externalId } of customers) {
    if (provider !== web.provider) continue;
    await web.closeCheckouts(externalId);
    // Paid a moment ago: the webhook may still be on its way.
    const live = await web.listSubscriptions(externalId);
    if (live.some(canStillCharge)) return true;
  }

  return false;
};

/** Read them before: the database drops them together with their owner. */
export const getProviderCustomerIds = async (referenceId: string) =>
  (
    await getCustomersByReferenceId(referenceId, { provider: web.provider })
  ).map(({ externalId }) => externalId);

/**
 * After the owner is gone: ends what was started or paid in the meantime. The
 * owner of YOVLO hears of it, since that payment may need a refund.
 */
export const endLateSubscriptions = async (customerIds: string[]) => {
  for (const customerId of customerIds) {
    try {
      await web.closeCheckouts(customerId);
      const live = await web.listSubscriptions(customerId);
      for (const { externalId } of live.filter(canStillCharge)) {
        await web.cancelSubscription(externalId);
        logger.error(`Canceled ${externalId}: its account was just deleted`);
        reportLate(new Error("Paid while the account was being deleted"));
      }
    } catch (error) {
      logger.error(`Check ${customerId}: its account was just deleted`, error);
      reportLate(error);
    }
  }
};

const reportLate = (error: unknown) =>
  reportFailure(error, {
    area: "payments",
    code: "subscription_after_deletion",
  });
