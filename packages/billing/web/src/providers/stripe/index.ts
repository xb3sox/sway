import { BillingProvider } from "../types";
import { checkout } from "./checkout";
import { getBillingPortal } from "./customer";
import { cancelSubscription, closeCheckouts, listSubscriptions } from "./live";
import { updateSubscription } from "./subscription";
import { getUsage, recordUsage } from "./usage";
import { webhookHandler } from "./webhook";

import type { BillingProviderStrategy } from "../types";

export const strategy = {
  webhookHandler,
  checkout,
  getBillingPortal,
  updateSubscription,
  closeCheckouts,
  listSubscriptions,
  cancelSubscription,
  recordUsage,
  getUsage,
  provider: BillingProvider.STRIPE,
} satisfies BillingProviderStrategy;
