/** Cloud drafts per user, across all server instances: rolling caps. */
export const LIMITS = [
  { window: 10 * 60_000, max: 60 },
  { window: 24 * 60 * 60_000, max: 600 },
] as const;
