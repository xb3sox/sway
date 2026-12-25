export const Flag = {
  /** YOVLO: anything that acts on its own (auto-swipe, auto-send). Kill switch. */
  YOVLO_AUTOMATION: "yovlo-automation",
  /** YOVLO: automatic actions are offered in the visitor's country. */
  YOVLO_AUTOMATION_REGION: "yovlo-automation-region",
  /** YOVLO: opt-in photo-aware openers (vision). Kill switch. */
  YOVLO_PHOTO_OPENERS: "yovlo-photo-openers",
} as const;

export type Flag = (typeof Flag)[keyof typeof Flag];
