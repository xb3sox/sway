import { storage } from "./storage";
import { composerValue, isConversationPage, isLoggedOutPage } from "./tinder";

import type { BrokenSelector } from "./storage";

/**
 * Tinder DOM canary: when Tinder ships new markup, auto stops itself (every
 * settings read turns "auto" into "ask") and the panel says so, instead of
 * typing or swiping on the wrong target. Drafts keep working.
 */

/**
 * Failed ticks in a row before auto pauses. At one tick every 5s that is
 * ~15s of a broken page: longer than a slow page load, short enough that
 * at most one auto action (they run every 45s+) could fall in between.
 */
export const CANARY_FAILS = 3;
export const CANARY_EVERY_MS = 5000;

/** Check order: the first failing one is the reported `which`. */
const CHECKS: readonly BrokenSelector[] = ["main", "composer", "thread"];

/** pass (true) / fail (false) per selector this page must have. */
export type SelectorHealth = Partial<Record<BrokenSelector, boolean>>;

/**
 * Each selector SWAY acts through that this page must have. Nothing outside
 * the app (login, landing): those pages say nothing about the app's markup.
 */
export const selectorHealth = (
  doc: Document,
  url = doc.location.href,
): SelectorHealth => {
  if (!new URL(url).pathname.startsWith("/app")) return {};
  if (isLoggedOutPage(doc, url)) return {};
  const main = Boolean(doc.querySelector("main"));
  if (!isConversationPage(url)) return { main };
  return {
    main,
    // `form textarea` with a submit button: where sends are typed.
    composer: composerValue(doc) !== null,
    // The message list `extractThread` reads (`ol[aria-label] div[role="article"]`).
    thread: Boolean(doc.querySelector("ol[aria-label]")),
  };
};

/**
 * Failed ticks in a row, per selector. A page only moves the selectors it
 * checks: a pass on the swipe stack (main only) never resets a broken chat
 * selector, so the chat round's short visits still add up.
 */
export type Canary = Partial<Record<BrokenSelector, number>>;

export const NO_CANARY: Canary = {};

/** The canary after one more reading. */
export const nextCanary = (prev: Canary, health: SelectorHealth): Canary => {
  const next = { ...prev };
  for (const check of CHECKS) {
    const ok = health[check];
    if (ok !== undefined) next[check] = ok ? 0 : (prev[check] ?? 0) + 1;
  }
  return next;
};

/** The first selector failing CANARY_FAILS ticks in a row, or null. */
export const brokenSelector = (canary: Canary) =>
  CHECKS.find((check) => (canary[check] ?? 0) >= CANARY_FAILS) ?? null;

/**
 * Reads the page, then pauses auto once a selector failed CANARY_FAILS ticks
 * in a row. Resumes only when every selector that failed has passed again.
 */
export const canaryTick = async (
  doc: Document,
  prev: Canary,
  url = doc.location.href,
): Promise<Canary> => {
  const health = selectorHealth(doc, url);
  const next = nextCanary(prev, health);
  const which = brokenSelector(next);
  if (which) {
    await storage.setTinderChanged({ which, at: Date.now() });
    return next;
  }
  // A pause from an earlier tab or load clears once its selector passes here.
  const known = await storage.getTinderChanged();
  const stillFailing = CHECKS.some((check) => (next[check] ?? 0) > 0);
  if (known && health[known.which] === true && !stillFailing)
    await storage.setTinderChanged(null);
  return next;
};
