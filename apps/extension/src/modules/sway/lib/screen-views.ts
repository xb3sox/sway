/**
 * Pure choices behind the Dates, Matches and Insights screens: what leads,
 * which single action a row offers, and how the week reads. No storage.
 */
import { dayStart, whenOf } from "./journey";

import type { insightsOf } from "./journey";
import type { Conversation } from "./storage";

const HOUR = 3_600_000;
const MINUTE = 60_000;

/**
 * "in 25 minutes", "in 3 hours", "tomorrow", "in 4 days": how soon a planned
 * time is, by calendar day. Callers pass future times only.
 */
export const howSoon = (at: number, locale: string, now = Date.now()) => {
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const ms = at - now;
  if (ms < MINUTE) return rtf.format(0, "second");
  if (ms < HOUR) return rtf.format(Math.round(ms / MINUTE), "minute");
  const days = Math.round((dayStart(at) - dayStart(now)) / (24 * HOUR));
  return days === 0
    ? rtf.format(Math.round(ms / HOUR), "hour")
    : rtf.format(days, "day");
};

/** The date that leads the screen: the soonest one with a readable day still ahead. */
export const nextDateOf = (upcoming: Conversation[], now = Date.now()) =>
  upcoming.find((c) => {
    const at = whenOf(c.date?.when);
    return at !== null && at > now;
  }) ?? null;

export const DATE_ACTIONS = {
  setDay: "setDay",
  confirm: "confirm",
  open: "open",
} as const;
export type DateAction = (typeof DATE_ACTIONS)[keyof typeof DATE_ACTIONS];

/** One action per upcoming date: pick a day, confirm it, or (confirmed) open the chat. */
export const dateActionOf = (c: Conversation): DateAction =>
  whenOf(c.date?.when) === null
    ? "setDay"
    : c.date?.stage === "confirmed"
      ? "open"
      : "confirm";

/** New matches with a draft ready first; otherwise the order stays (newest first). */
export const matchRowsOf = (matches: Conversation[]) => [
  ...matches.filter((c) => c.draft),
  ...matches.filter((c) => !c.draft),
];

type Insights = ReturnType<typeof insightsOf>;

export const INSIGHT_KINDS = {
  dates: "dates",
  replyRate: "replyRate",
  sent: "sent",
  swiped: "swiped",
} as const;
export type InsightKind = (typeof INSIGHT_KINDS)[keyof typeof INSIGHT_KINDS];

export interface InsightNumber {
  kind: InsightKind;
  value: number;
}

/**
 * The week's numbers, most meaningful first, zeros left out: dates, then
 * reply rate (only once openers went out), then messages, then swipes.
 */
export const insightNumbersOf = (i: Insights): InsightNumber[] => {
  const all: Array<InsightNumber | null> = [
    { kind: "dates", value: i.dates },
    i.replyRate === null
      ? null
      : { kind: "replyRate", value: Math.round(i.replyRate * 100) },
    { kind: "sent", value: i.sent },
    { kind: "swiped", value: i.swiped },
  ];
  return all.filter((n): n is InsightNumber => n !== null && n.value > 0);
};

/**
 * Weekday names for the 7 chart bars, oldest first, ending today. Narrow
 * names fit under a bar at 320 px (Arabic short names are whole words);
 * long ones are for the text alternative.
 */
export const dayLabelsOf = (
  locale: string,
  now = Date.now(),
  weekday: "narrow" | "long" = "narrow",
) => {
  const fmt = new Intl.DateTimeFormat(locale, { weekday });
  return Array.from({ length: 7 }, (_, i) => fmt.format(dayStart(now, i - 6)));
};
