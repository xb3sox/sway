export const Flag = {
  DEMO: "demo",
  /** SWAY: anything that acts on its own (auto-swipe, auto-send). Kill switch. */
  SWAY_AUTOMATION: "sway-automation",
  /** SWAY: opt-in photo-aware openers (vision). Kill switch. */
  SWAY_PHOTO_OPENERS: "sway-photo-openers",
} as const;

export type Flag = (typeof Flag)[keyof typeof Flag];
