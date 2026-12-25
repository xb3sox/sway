import { isPlusOnSale } from "@workspace/billing";
import { intlLocale } from "@workspace/shared/utils";
import { Badge } from "@workspace/ui-web/badge";
import { buttonVariants } from "@workspace/ui-web/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui-web/card";
import { Icons } from "@workspace/ui-web/icons";

import { pathsConfig } from "~/config/paths";
import { getTranslation } from "~/lib/i18n";
import { TurboLink } from "~/modules/common/turbo-link";

import { ActivityChart } from "./activity-chart";

import type { weeklyConfirmed } from "./summary";

interface YovloTrendProps {
  weeks: ReturnType<typeof weeklyConfirmed>;
  isPremium: boolean;
}
export const YovloTrend = async ({ weeks, isPremium }: YovloTrendProps) => {
  const { t, i18n } = await getTranslation({ ns: ["dashboard", "billing"] });
  const title = t("user.yovlo.trend.title");
  if (!isPremium)
    return (
      <Card className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl border-dashed px-4 py-3 sm:flex sm:flex-wrap sm:px-5">
        <span className="bg-muted flex size-9 shrink-0 items-center justify-center rounded-lg">
          <Icons.Lock aria-hidden className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold">{title}</h2>
            <Badge variant="outline" className="rounded-md">
              {t("billing:plan.premium.name")}
            </Badge>
          </div>
          <p className="text-muted-foreground mt-1 text-xs">
            {t("user.yovlo.trend.premium")}
          </p>
        </div>
        {isPlusOnSale() ? (
          <TurboLink
            href={pathsConfig.dashboard.user.settings.billing}
            className={buttonVariants({
              variant: "outline",
              size: "sm",
              className: "col-start-2 justify-self-start sm:ms-auto",
            })}
          >
            {t("user.yovlo.trend.upgrade")}
            <Icons.ArrowUpRight className="size-4" aria-hidden />
          </TurboLink>
        ) : (
          <span className="text-muted-foreground col-start-2 justify-self-start text-sm sm:ms-auto">
            {t("billing:comingLater")}
          </span>
        )}
      </Card>
    );
  const number = new Intl.NumberFormat(intlLocale(i18n.language));
  const total = weeks.reduce((sum, w) => sum + w.count, 0);
  return (
    <Card className="rounded-xl">
      <CardHeader className="gap-2 space-y-0 px-4 pt-4 pb-2 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">{title}</CardTitle>
          <Badge variant="outline" className="rounded-md">
            {number.format(weeks.length)} {t("user.yovlo.trend.weeksLabel")}
          </Badge>
        </div>
        <CardDescription className="text-xs">
          {t(`user.yovlo.trend.${total ? "description" : "empty"}`, {
            weeks: number.format(weeks.length),
          })}
        </CardDescription>
        <div className="flex items-baseline gap-3">
          <span className="text-3xl font-semibold tabular-nums">
            {number.format(total)}
          </span>
          <p className="text-muted-foreground text-xs">
            {t("user.yovlo.trend.latest", {
              value: number.format(weeks.at(-1)?.count ?? 0),
            })}
          </p>
        </div>
      </CardHeader>
      <CardContent className="min-w-0 px-3 pb-4 sm:px-5">
        <ActivityChart
          title={title}
          data={weeks}
          mode="area"
          series={[{ key: "count", label: title, color: "var(--success)" }]}
        />
      </CardContent>
    </Card>
  );
};
