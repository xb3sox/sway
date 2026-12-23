import type { YovloSyncInput } from "@workspace/api/schema";

type YovloDate = YovloSyncInput["dates"][number];

const WEEK = 7 * 86_400_000;

/** Dashboard numbers from a synced snapshot: goal, upcoming, confirmed. */
export const summarize = ({ goal, dates }: YovloSyncInput, now: number) => ({
  goal,
  upcoming: dates
    .filter((d) => d.when && Date.parse(d.when) >= now)
    .sort((a, b) => Date.parse(a.when ?? "") - Date.parse(b.when ?? "")),
  confirmed: dates.filter((d) => d.stage === "confirmed").length,
});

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
