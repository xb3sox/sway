import type { SwaySyncInput } from "@workspace/api/schema";

type SwayActivity = SwaySyncInput["activity"][number];

const WEEK = 7 * 86_400_000;

/** Dashboard numbers from a synced snapshot: last 7 days + upcoming dates. */
export const summarize = (
  { goal, dates, activity }: SwaySyncInput,
  now: number,
) => {
  const week = activity.filter((a) => a.at > now - WEEK);
  const count = (...kinds: SwayActivity["kind"][]) =>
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
