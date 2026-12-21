import type { Conversation } from "./storage";

/**
 * When a Boost pays off most: the hours the user's matches actually write
 * (their messages over the last 90 days), on top of Tinder's well-known
 * evening peak. Derived, never stored. YOVLO only suggests the time: Boosts
 * are paid, so the user always taps it in Tinder themselves.
 */

const HOUR = 3_600_000;
const WINDOW = 90 * 24 * HOUR;
/** Below this many of their messages, the usual peak still leads. */
export const BOOST_LEARNED = 20;

/** Usual peak: evenings, Sunday strongest, Friday/Saturday nights out. */
const prior = (day: number, hour: number) =>
  (hour >= 19 && hour <= 22 ? 1 : hour === 18 || hour === 23 ? 0.5 : 0) *
  (day === 0 ? 1.5 : day === 5 || day === 6 ? 0.7 : 1);

export interface BoostTime {
  /** Start of the best upcoming hour. */
  at: Date;
  /** The current hour is (close to) the best one. */
  now: boolean;
  /** Based on the user's own matches, not only the usual peak. */
  learned: boolean;
}

export const boostTime = (
  conversations: Conversation[],
  now = new Date(),
): BoostTime => {
  const grid = Array.from({ length: 7 }, () =>
    Array.from({ length: 24 }, () => 0),
  );
  let seen = 0;
  for (const m of conversations.flatMap((c) => c.messages)) {
    if (m.role !== "them" || !m.sentAt) continue;
    const at = new Date(m.sentAt);
    if (Number.isNaN(at.getTime()) || now.getTime() - at.getTime() > WINDOW)
      continue;
    grid[at.getDay()]![at.getHours()]! += 1;
    seen += 1;
  }
  // The prior weighs like a few weeks of messages; real data takes over.
  const weight = Math.max(3, seen / 20);
  const raw = (d: number, h: number) => grid[d]![h]! + weight * prior(d, h);
  // A Boost lasts ~30 minutes: neighbouring hours count a little.
  const score = (d: number, h: number) =>
    raw(d, h) + 0.4 * (raw(d, (h + 23) % 24) + raw(d, (h + 1) % 24));

  // Best hour of the coming week, starting with the current one.
  const start = new Date(now);
  start.setMinutes(0, 0, 0);
  let best = start;
  let top = -1;
  for (let i = 0; i < 7 * 24; i++) {
    const slot = new Date(start.getTime() + i * HOUR);
    const s = score(slot.getDay(), slot.getHours());
    if (s > top + 1e-9) {
      top = s;
      best = slot;
    }
  }
  const current = score(start.getDay(), start.getHours());

  return {
    at: best,
    now: best.getTime() === start.getTime() || current >= 0.9 * top,
    learned: seen >= BOOST_LEARNED,
  };
};
