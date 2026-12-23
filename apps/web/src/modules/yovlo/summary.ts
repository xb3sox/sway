import type { YovloSyncInput } from "@workspace/api/schema";

type YovloActivity = YovloSyncInput["activity"][number];
type YovloDate = YovloSyncInput["dates"][number];

const WEEK = 7 * 86_400_000;

/** Dashboard numbers from a synced snapshot: last 7 days + upcoming dates. */
export const summarize = (
  { goal, dates, activity }: YovloSyncInput,
  now: number,
) => {
  const week = activity.filter((a) => a.at > now - WEEK && a.at <= now);
  const count = (...kinds: YovloActivity["kind"][]) =>
    week.filter((a) => kinds.includes(a.kind)).length;

  return {
    goal,
    week: {
      likes: count("like"),
      sent: count("sent", "followUp", "invite"),
      dates: count("date"),
    },
    upcoming: dates
      .filter((d) => d.when && Date.parse(d.when) >= now)
      .sort((a, b) => Date.parse(a.when ?? "") - Date.parse(b.when ?? "")),
    confirmed: dates.filter((d) => d.stage === "confirmed").length,
  };
};

/** Weeks shown in the premium trend (the newest is the last 7 days). */
export const TREND_WEEKS = 8;

/**
 * Confirmed dates per rolling week (start, end], oldest first. Uses the
 * synced `dates` (newest 200 kept) since activity holds only 300 entries.
 */
export const weeklyConfirmed = (
  dates: Pick<YovloDate, "stage" | "at">[],
  now: number,
) =>
  Array.from({ length: TREND_WEEKS }, (_, i) => {
    const end = now - (TREND_WEEKS - 1 - i) * WEEK;
    const start = end - WEEK;
    return {
      start,
      end,
      count: dates.filter(
        (d) => d.stage === "confirmed" && d.at > start && d.at <= end,
      ).length,
    };
  });
