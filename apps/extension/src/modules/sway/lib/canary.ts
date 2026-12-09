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

/** Did this page have anything to check? */
const judged = (health: SelectorHealth) =>
  CHECKS.some((check) => check in health);

export interface Canary {
  /** Failed ticks in a row. */
  fails: number;
  which: BrokenSelector | null;
}

export const NO_CANARY: Canary = { fails: 0, which: null };

/** The canary after one more reading: a pass resets it, a page with no checks keeps it. */
export const nextCanary = (prev: Canary, health: SelectorHealth): Canary => {
  if (!judged(health)) return prev;
  const which = CHECKS.find((check) => health[check] === false) ?? null;
  return which ? { fails: prev.fails + 1, which } : NO_CANARY;
};

/** Reads the page, then pauses auto after CANARY_FAILS fails or resumes it on a pass. */
export const canaryTick = async (
  doc: Document,
  prev: Canary,
  url = doc.location.href,
): Promise<Canary> => {
  const health = selectorHealth(doc, url);
  if (!judged(health)) return prev;
  const next = nextCanary(prev, health);
  if (next.fails === 0) await storage.setTinderChanged(null);
  else if (next.fails >= CANARY_FAILS && next.which)
    await storage.setTinderChanged({ which: next.which, at: Date.now() });
  return next;
};
