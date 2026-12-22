import { BillingPlan } from "../types";

/** YOVLO Free: drafts with the user's own AI, all data on the device. */
const FREE_FEATURES = {
  /** Drafts from a local model (Ollama) or the user's own AI key. */
  OWN_AI: "OWN_AI",
  /** Names, chats and places never leave the device. */
  ON_DEVICE: "ON_DEVICE",
  /** Opt-in sync of goals, dates and activity counts (never chats). */
  SYNC: "SYNC",
} as const;

/** YOVLO Premium: everything in Free, plus hosted drafts. */
const PREMIUM_FEATURES = {
  ...FREE_FEATURES,
  /** Drafts from YOVLO's hosted AI (no local model or key needed). */
  YOVLO_CLOUD_AI: "YOVLO_CLOUD_AI",
} as const;

/**
 * YOVLO sells no Enterprise plan. The id stays in `BillingPlan` (and its
 * name in billing.json) for the billing utils, with Premium's features.
 */
export const FEATURES = {
  [BillingPlan.FREE]: FREE_FEATURES,
  [BillingPlan.PREMIUM]: PREMIUM_FEATURES,
  [BillingPlan.ENTERPRISE]: PREMIUM_FEATURES,
} as const;

export type Feature =
  | (typeof FREE_FEATURES)[keyof typeof FREE_FEATURES]
  | (typeof PREMIUM_FEATURES)[keyof typeof PREMIUM_FEATURES];
