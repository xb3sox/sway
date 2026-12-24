import { intlLocale } from "@workspace/shared/utils";

const DAY = 24 * 60 * 60 * 1000;

export interface DayLabel {
  short: string;
  narrow: string;
}

/** Local midnight `back` days before the day `now` falls in. */
const dayStart = (now: number, back: number) => {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - back);
  return d.getTime();
};

/**
 * Activity per local calendar day, oldest to newest; the last one is today.
 * Calendar days (not rolling 24 hours) so each count sits under its own weekday.
 */
export const weekCounts = (
  activity: { at: number }[],
  now = Date.now(),
): number[] =>
  Array.from({ length: 7 }, (_, i) => {
    const from = dayStart(now, 6 - i);
    const to = i === 6 ? Number.POSITIVE_INFINITY : dayStart(now, 5 - i);
    return activity.filter((a) => a.at >= from && a.at < to).length;
  });

/** One label per `weekCounts` bucket, oldest to newest; the last one is today. */
export const dayLabels = (now: number, locale: string): DayLabel[] => {
  const short = new Intl.DateTimeFormat(intlLocale(locale), {
    weekday: "short",
  });
  const narrow = new Intl.DateTimeFormat(intlLocale(locale), {
    weekday: "narrow",
  });
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(dayStart(now, 6 - i) + DAY / 2);
    return { short: short.format(day), narrow: narrow.format(day) };
  });
};

/** "Mon 3, Tue 0, …" for the chart's text alternative. */
export const activityList = (
  now: number,
  counts: number[],
  locale: string,
): string =>
  new Intl.ListFormat(intlLocale(locale), {
    style: "short",
    type: "unit",
  }).format(
    dayLabels(now, locale).map((d, i) => `${d.short} ${counts[i] ?? 0}`),
  );

export interface WeekView {
  counts: number[];
  labels: DayLabel[];
  /** The chart's text alternative. */
  list: string;
  peak: number;
}

/** Everything the chart shows, from one clock reading. */
export const weekView = (
  activity: { at: number }[],
  locale: string,
  now = Date.now(),
): WeekView => {
  const counts = weekCounts(activity, now);
  return {
    counts,
    labels: dayLabels(now, locale),
    list: activityList(now, counts, locale),
    peak: Math.max(1, ...counts),
  };
};

/** The tallest bar; never below 1 so an empty week does not divide by zero. */
export const peakOf = (counts: number[]): number => Math.max(1, ...counts);
