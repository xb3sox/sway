import * as z from "zod";

export const getBillingPortalSchema = z.object({
  redirectUrl: z.url(),
  referenceId: z.string(),
  /** Opens the page that cancels this subscription, not the overview. */
  cancelSubscriptionId: z.string().optional(),
});

export type GetBillingPortalPayload = z.infer<typeof getBillingPortalSchema>;
