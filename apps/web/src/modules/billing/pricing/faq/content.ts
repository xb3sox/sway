import { pathsConfig } from "~/config/paths";

/** Pricing page billing FAQ, in reading order. */
export const billingFaq = ["trial", "cancel", "refund"] as const;

/** The trial question only makes sense while Plus can be bought. */
export const getBillingFaq = (isPlusOnSale: boolean) =>
  billingFaq.filter((key) => key !== "trial" || isPlusOnSale);

/** Refund policy (`packages/cms` legal), linked from pricing and checkout. */
export const refundPolicyHref = pathsConfig.marketing.legal("refund-policy");
