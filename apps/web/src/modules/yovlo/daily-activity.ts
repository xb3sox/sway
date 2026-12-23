import type { YovloSyncInput } from "@workspace/api/schema";

export type YovloActivityLog = YovloSyncInput["activity"];

/** The calendar day `at` falls on in `timeZone`, as noon UTC of that date. */
const calendarDay = (format: Intl.DateTimeFormat, at: number) => {
  const parts = Object.fromEntries(
    format.formatToParts(at).map(({ type, value }) => [type, Number(value)]),
  );
  return Date.UTC(parts.year ?? 0, (parts.month ?? 1) - 1, parts.day ?? 1, 12);
};

/**
 * Today and the 6 calendar days before it, oldest first, in the user's time
 * zone. `end` is noon UTC of each date: format it in UTC, not in `timeZone`.
 */
export function dailyActivity(
  activity: YovloActivityLog,
  now: number,
  timeZone: string,
) {
  const format = new Intl.DateTimeFormat("en-US-u-ca-gregory-nu-latn", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  });
  const past = activity
    .filter((a) => a.at <= now)
    .map((a) => ({ kind: a.kind, day: calendarDay(format, a.at) }));
  const today = new Date(calendarDay(format, now));

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setUTCDate(date.getUTCDate() - (6 - index));
    const end = date.getTime();
    const entries = past.filter((a) => a.day === end);
    return {
      end,
      sent: entries.filter(
        (a) =>
          a.kind === "sent" || a.kind === "followUp" || a.kind === "invite",
      ).length,
      likes: entries.filter((a) => a.kind === "like").length,
      dates: entries.filter((a) => a.kind === "date").length,
    };
  });
}
