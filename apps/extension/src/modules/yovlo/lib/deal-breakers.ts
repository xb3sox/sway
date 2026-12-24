import type { TranslationKey } from "./i18n";

type Translate = (key: TranslationKey) => string;

/**
 * One-tap common deal-breakers. The English value is what is stored, matched
 * as words in profiles and respected by drafts; the user sees the label.
 */
export const SUGGESTED_DEAL_BREAKERS = {
  smoker: "prefs.dealBreaker.smoker",
  married: "prefs.dealBreaker.married",
  "long distance": "prefs.dealBreaker.longDistance",
  "no kids": "prefs.dealBreaker.noKids",
} as const satisfies Record<string, TranslationKey>;

const isSuggested = (
  value: string,
): value is keyof typeof SUGGESTED_DEAL_BREAKERS =>
  Object.hasOwn(SUGGESTED_DEAL_BREAKERS, value);

/** The user's own words stay as typed. */
export const dealBreakerLabel = (value: string, t: Translate) =>
  isSuggested(value) ? t(SUGGESTED_DEAL_BREAKERS[value]) : value;

const SKIP = "✗ ";

/** The last auto-swipe action, as `decideSwipe` labels it, for the user. */
export const swipeActionLabel = (action: string, t: Translate) =>
  action.startsWith(SKIP)
    ? `${SKIP}${dealBreakerLabel(action.slice(SKIP.length), t)}`
    : action;
