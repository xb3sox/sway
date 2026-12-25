import { FREE_CLOUD_DRAFTS } from "@workspace/billing";

/**
 * Cloud drafts per user, across all server instances: rolling caps. The
 * monthly cap bounds what one Premium user (or a stolen session) can cost:
 * see docs/unit-economics.md before raising it.
 */
export const LIMITS = [
  { window: 10 * 60_000, max: 60 },
  { window: 24 * 60 * 60_000, max: 600 },
  { window: 30 * 24 * 60 * 60_000, max: 1_000 },
] as const;

/**
 * Drafts our own service failed to write are given back, so this caps what
 * they can ask of the AI provider: after this many failures in the window,
 * the server answers 503 without calling it.
 */
export const FAILED_DRAFTS = { window: 10 * 60_000, max: 10 } as const;

/** The server stops the AI after this; the panel waits a little longer. */
export const DRAFT_TIMEOUT_MS = 30_000;

/**
 * Free drafts, once per account. One is held while it is written; a hold ends
 * by itself, so a crash neither loses a draft nor gives one away. Tries that
 * gave no answer (nothing to show, too slow, or the panel left) cost the user
 * nothing but may cost us: `tries` caps them, see docs/unit-economics.md. Calls
 * the provider refused cost nothing; `FAILED_DRAFTS` caps those.
 */
export const FREE_DRAFTS = {
  total: FREE_CLOUD_DRAFTS,
  hold: 2 * 60_000,
  tries: { window: 24 * 60 * 60_000, max: 30 },
} as const;
