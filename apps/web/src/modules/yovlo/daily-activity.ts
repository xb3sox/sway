import type { YovloSyncInput } from "@workspace/api/schema";

const DAY = 86_400_000;

/** Seven rolling 24h buckets (start, end], matching the dashboard totals. */
export function dailyActivity(
  activity: YovloSyncInput["activity"],
  now: number,
) {
  return Array.from({ length: 7 }, (_, index) => {
    const end = now - (6 - index) * DAY;
    const entries = activity.filter((a) => a.at > end - DAY && a.at <= end);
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
