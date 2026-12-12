import { pathsConfig } from "~/config/paths";

/** Pricing page billing FAQ, in reading order. */
export const billingFaq = ["trial", "cancel", "refund"] as const;

/** Refund policy (`packages/cms` legal), linked from pricing and checkout. */
export const refundPolicyHref = pathsConfig.marketing.legal("refund-policy");
