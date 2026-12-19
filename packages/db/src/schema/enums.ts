/**
 * Plain enum values, free of Drizzle, so browser code (billing types on the
 * pricing page) can use them without loading the whole schema.
 */
export const SUBSCRIPTION_STATUSES = [
  "active",
  "canceled",
  "incomplete",
  "incomplete_expired",
  "past_due",
  "paused",
  "trialing",
  "unpaid",
] as const;

export const PAYMENT_STATUSES = ["pending", "succeeded", "failed"] as const;
