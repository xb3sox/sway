"use client";

import { useTranslation } from "@workspace/i18n";
import { intlLocale } from "@workspace/shared/utils";

import { ActivityChart } from "./activity-chart";
import { dailyActivity } from "./daily-activity";
import { useBrowserTimeZone } from "./local-time";

import type { YovloActivityLog } from "./daily-activity";

interface WeekActivityProps {
  activity: YovloActivityLog;
  now: number;
}

/** First and last day of the chart, e.g. "Dec 18 – Dec 24". */
export function WeekRange({ now }: Pick<WeekActivityProps, "now">) {
  const { i18n } = useTranslation("dashboard");
  const days = dailyActivity([], now, useBrowserTimeZone());
  const format = new Intl.DateTimeFormat(intlLocale(i18n.language), {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

  return [days[0], days.at(-1)]
    .map((day) => format.format(day?.end))
    .join(" – ");
}

/** One total for the last 7 days: always the sum of the chart's bars. */
export function WeekTotal({
  activity,
  now,
  kind,
}: WeekActivityProps & { kind: "sent" | "likes" | "dates" }) {
  const { i18n } = useTranslation("dashboard");
  const days = dailyActivity(activity, now, useBrowserTimeZone());

  return new Intl.NumberFormat(intlLocale(i18n.language)).format(
    days.reduce((sum, day) => sum + day[kind], 0),
  );
}

export function WeekChart({
  activity,
  now,
  ...props
}: WeekActivityProps &
  Omit<React.ComponentProps<typeof ActivityChart>, "data" | "timeZone">) {
  const days = dailyActivity(activity, now, useBrowserTimeZone());

  return <ActivityChart {...props} data={days} timeZone="UTC" />;
}
