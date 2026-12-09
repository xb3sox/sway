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
