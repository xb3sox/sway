import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui-web/card";

import { pathsConfig } from "~/config/paths";
import { getTranslation } from "~/lib/i18n";
import { TurboLink } from "~/modules/common/turbo-link";

import type { weeklyConfirmed } from "./summary";

interface YovloTrendProps {
  weeks: ReturnType<typeof weeklyConfirmed>;
  isPremium: boolean;
}

/** Premium: confirmed dates per week. Free: what the trend is + upgrade link. */
export const YovloTrend = async ({ weeks, isPremium }: YovloTrendProps) => {
  const { t, i18n } = await getTranslation({ ns: "dashboard" });

  if (!isPremium) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("user.yovlo.trend.title")}</CardTitle>
          <CardDescription>
            {t("user.yovlo.trend.premium")}{" "}
            <TurboLink
              href={pathsConfig.dashboard.user.settings.billing}
              className="text-primary font-medium underline underline-offset-4"
            >
              {t("user.yovlo.trend.upgrade")}
            </TurboLink>
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const number = new Intl.NumberFormat(i18n.language);
  const day = new Intl.DateTimeFormat(i18n.language, {
    day: "numeric",
    month: "short",
  });
  const max = Math.max(1, ...weeks.map((w) => w.count));
  const total = weeks.reduce((sum, w) => sum + w.count, 0);
  const label = (week: (typeof weeks)[number]) =>
    t("user.yovlo.trend.week", {
      start: day.format(new Date(week.start)),
      end: day.format(new Date(week.end)),
      value: number.format(week.count),
    });

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("user.yovlo.trend.title")}</CardTitle>
        <CardDescription>
          {t(`user.yovlo.trend.${total ? "description" : "empty"}`, {
            weeks: number.format(weeks.length),
          })}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ol
          className="border-border flex h-32 items-end gap-0.5 border-b"
          aria-label={t("user.yovlo.trend.title")}
        >
          {weeks.map((week) => (
            <li
              key={week.end}
              title={label(week)}
              className="flex h-full flex-1 flex-col items-center justify-end gap-1"
            >
              <span className="sr-only">{label(week)}</span>
              <span
                aria-hidden
                className="bg-primary w-full max-w-10 rounded-t-[4px]"
                style={{ height: `${(week.count / max) * 100}%` }}
              />
            </li>
          ))}
        </ol>
        <div
          aria-hidden
          className="text-muted-foreground mt-2 flex justify-between text-xs"
        >
          <span>{day.format(new Date(weeks[0]?.start ?? 0))}</span>
          <span>
            {t("user.yovlo.trend.latest", {
              value: number.format(weeks.at(-1)?.count ?? 0),
            })}
          </span>
        </div>
      </CardContent>
    </Card>
  );
};
