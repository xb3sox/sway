/**
 * Read-only views the panel screens need, derived from stored data —
 * nothing here is stored, so it can never drift out of sync.
 */
import { learnOpeners } from "./learn";

import type { Activity, Conversation } from "./storage";

const DAY = 86_400_000;

const hasTalk = (c: Conversation) =>
  c.messages.length > 0 || Boolean(c.preview);

/** New matches: nobody wrote yet. */
export const matchesOf = (conversations: Conversation[]) =>
  conversations
    .filter((c) => !hasTalk(c))
    .sort((a, b) => b.updatedAt - a.updatedAt);

/** Chats: at least one message. */
export const chatsOf = (conversations: Conversation[]) =>
  conversations.filter(hasTalk);

/** The planned time in ms, or null when the day is missing or unreadable ("Sat 7 pm"). */
export const whenOf = (when: string | undefined): number | null => {
  const at = when ? Date.parse(when) : Number.NaN;
  return Number.isNaN(at) ? null : at;
};

/**
 * Proposed or confirmed dates; past = planned day already gone. Upcoming:
 * soonest first, dates without a readable day last.
 */
export const datesOf = (conversations: Conversation[], now = Date.now()) => {
  const dated = conversations
    .filter((c) => c.date)
    .sort(
      (a, b) =>
        (whenOf(a.date!.when) ?? Infinity) -
          (whenOf(b.date!.when) ?? Infinity) || a.date!.at - b.date!.at,
    );
  const isPast = (c: Conversation) => {
    const at = whenOf(c.date!.when);
    return at !== null && at < now - DAY / 4;
  };

  return {
    upcoming: dated.filter((c) => !isPast(c)),
    past: dated.filter(isPast).reverse(),
  };
};

/** Local midnight `offset` calendar days from `now` (DST-safe: steps by date, not by 24 h). */
export const dayStart = (now: number, offset = 0) => {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return d.getTime();
};

/** Real numbers for the last 7 days (activity log) + what's working (threads). */
export const insightsOf = (
  activity: Activity[],
  conversations: Conversation[],
  now = Date.now(),
) => {
  const recent = activity.filter((a) => a.at > now - 7 * DAY);
  const count = (...kinds: Activity["kind"][]) =>
    recent.filter((a) => kinds.includes(a.kind)).length;
  const openers = learnOpeners(conversations);
  // Oldest → newest, one bucket per local calendar day, today last.
  const perDay = Array.from({ length: 7 }, (_, i) => {
    const start = dayStart(now, i - 6);
    const end = dayStart(now, i - 5);
    return activity.filter((a) => a.at >= start && a.at < end && a.at <= now)
      .length;
  });

  return {
    swiped: count("like", "superLike", "pass"),
    liked: count("like", "superLike"),
    sent: count("sent", "followUp", "invite"),
    dates: count("date"),
    perDay,
    openers,
    /** Share of the user's openers that got any reply (null: none sent yet). */
    replyRate: openers.sent ? openers.replied / openers.sent : null,
  };
};
