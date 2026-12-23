import { storage } from "./storage";
import {
  composerValue,
  isConversationPage,
  isLoggedOutPage,
  wait,
} from "./tinder";

import type { BrokenSelector } from "./storage";

/**
 * Tinder DOM canary: when Tinder ships new markup, auto stops itself (every
 * settings read turns "auto" into "ask") and the panel says so, instead of
 * typing or swiping on the wrong target. Drafts keep working.
 */

/**
 * Failed ticks in a row before auto pauses. At one tick every 5s, plus the
 * second look, that is ~18s of a broken page: longer than a slow page load, short enough that
 * at most one auto action (they run every 45s+) could fall in between.
 */
export const CANARY_FAILS = 3;
export const CANARY_EVERY_MS = 5000;

/** Check order: the first failing one is the reported `which`. */
const CHECKS: readonly BrokenSelector[] = ["main", "composer", "thread"];

/** pass (true) / fail (false) per selector this page must have. */
export type SelectorHealth = Partial<Record<BrokenSelector, boolean>>;

/**
 * Each selector YOVLO acts through that this page must have. Nothing outside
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
    thread: threadReadable(doc),
  };
};

/** More list items than an empty chat's "You matched" note: real messages. */
const EMPTY_CHAT_ITEMS = 2;

/** A photo, GIF or voice note with no words (an avatar beside text is not one). */
const isMediaOnly = (article: Element) => {
  if (!article.querySelector("img, video, audio")) return false;
  const copy = article.cloneNode(true) as Element;
  for (const el of copy.querySelectorAll("time, .Hidden")) el.remove();
  return !copy.textContent?.trim();
};

/**
 * Can `extractThread` read this chat? Its list (`ol[aria-label]`), and when
 * messages show, at least one `div[role="article"]` with `div.msg span.text`.
 * A new match's list holds no messages yet and passes. Only photos, GIFs or
 * voice notes on show: there is no text to judge by, so it says nothing.
 */
const threadReadable = (doc: Document) => {
  const list = doc.querySelector("ol[aria-label]");
  if (!list) return false;
  const articles = list.querySelectorAll('div[role="article"]');
  if (articles.length) {
    if ([...articles].some((a) => a.querySelector("div.msg span.text")))
      return true;
    return [...articles].every(isMediaOnly) ? undefined : false;
  }
  return list.querySelectorAll(":scope > *").length <= EMPTY_CHAT_ITEMS;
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
 * in a row. Every failed selector is stored, and the pause lifts only once
 * each has passed again (in this tab or any later one).
 */
export const canaryTick = async (
  doc: Document,
  prev: Canary,
  url = doc.location.href,
): Promise<Canary> => {
  const health = selectorHealth(doc, url);
  const next = nextCanary(prev, health);
  const which = brokenSelector(next);
  const known = await storage.getTinderChanged();
  if (!known && !which) return next;
  const failing = CHECKS.filter(
    (check) =>
      (next[check] ?? 0) > 0 ||
      (known?.failing.includes(check) && health[check] !== true),
  );
  const [first] = failing;
  await storage.setTinderChanged(
    first
      ? {
          which: known?.which ?? which ?? first,
          at: known?.at ?? Date.now(),
          failing,
        }
      : null,
  );
  return next;
};

/** Before the second look: time for a page the user just opened to render. */
const SETTLE_MS = 1000;

interface RoundDeps {
  url?: () => string;
  settle?: () => Promise<unknown>;
  hidden?: () => boolean;
}

/**
 * One tick. A page that looks broken may only be loading, so it is read again
 * a moment later: it counts only if it is still the same page, still broken.
 * A hidden tab has no say: auto never acts there, and one Tinder put to sleep
 * would switch the pause on and off against the tab in view.
 */
export const canaryRound = async (
  doc: Document,
  prev: Canary,
  {
    url = () => doc.location.href,
    settle = () => wait(SETTLE_MS),
    hidden = () => doc.hidden,
  }: RoundDeps = {},
): Promise<Canary> => {
  if (hidden()) return prev;
  const at = url();
  if (Object.values(selectorHealth(doc, at)).includes(false)) {
    await settle();
    if (hidden() || url() !== at) return prev;
  }
  return canaryTick(doc, prev, at);
};
