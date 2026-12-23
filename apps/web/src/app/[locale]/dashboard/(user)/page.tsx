import { redirect } from "next/navigation";

import { handle } from "@workspace/api/utils";
import { Badge } from "@workspace/ui-web/badge";
import { buttonVariants } from "@workspace/ui-web/button";
import {
  Card,
  CardDescription,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui-web/card";
import { Icons } from "@workspace/ui-web/icons";
import { Progress } from "@workspace/ui-web/progress";

import { pathsConfig } from "~/config/paths";
import { api } from "~/lib/api/server";
import { getSession } from "~/lib/auth/server";
import { getTranslation } from "~/lib/i18n";
import { getMetadata } from "~/lib/metadata";
import {
  DashboardHeader,
  DashboardHeaderDescription,
  DashboardHeaderTitle,
} from "~/modules/common/layout/dashboard/header";
import { UserOrganizationInvitationsBanner } from "~/modules/organization/invitations/user/user-organization-invitations";
import { ActivityChart } from "~/modules/yovlo/activity-chart";
import { dailyActivity } from "~/modules/yovlo/daily-activity";
import { YovloEmpty } from "~/modules/yovlo/empty";
import { LocalTime } from "~/modules/yovlo/local-time";
import { summarize, weeklyConfirmed } from "~/modules/yovlo/summary";
import { YovloTrend } from "~/modules/yovlo/trend";

export const generateMetadata = getMetadata({
  title: "common:home",
  description: "dashboard:user.yovlo.description",
});
const currentTime = () => Date.now();

export default async function UserPage() {
  const session = await getSession();
  if (!session?.user) return redirect(pathsConfig.auth.login);
  const { t, i18n } = await getTranslation({ ns: ["dashboard", "common"] });
  const snapshot = await handle(api.yovlo.sync.$get)();
  const number = new Intl.NumberFormat(i18n.language);
  const header = (
    <DashboardHeader className="items-start p-0 sm:items-start">
      <div className="space-y-1">
        <DashboardHeaderTitle className="text-[28px] font-semibold tracking-tight sm:text-[34px]">
          {t("user.yovlo.overview")}
        </DashboardHeaderTitle>
        <DashboardHeaderDescription className="max-w-xl text-sm">
          {t("user.yovlo.description")}
        </DashboardHeaderDescription>
      </div>
      {!!snapshot && (
        <div className="flex w-full flex-col items-start gap-2 sm:w-auto sm:items-end">
          <a
            href="https://tinder.com/app/recs"
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants()}
          >
            {t("user.yovlo.openTinder")}
            <Icons.ArrowUpRight aria-hidden className="size-4" />
          </a>
          <div className="text-muted-foreground flex flex-col gap-1 text-xs sm:text-end">
            <h2 className="text-foreground flex items-center gap-1.5 font-medium sm:justify-end">
              <Icons.RefreshCw aria-hidden className="text-success size-3.5" />
              <LocalTime value={snapshot.syncedAt} label="sync" />
            </h2>
            <p className="max-w-xs text-[11px] leading-snug">
              {t("user.yovlo.syncHint")}
            </p>
          </div>
        </div>
      )}
    </DashboardHeader>
  );
  if (!snapshot)
    return (
      <>
        <UserOrganizationInvitationsBanner />
        {header}
        <YovloEmpty />
      </>
    );
  const cloud = await handle(api.yovlo.cloud.$get)();
  const now = currentTime();
  const summary = summarize(snapshot, now);
  const goal = summary.goal;
  const goalValue = goal
    ? `${number.format(goal.datesDone)} / ${number.format(goal.targetDates)}`
    : number.format(summary.confirmed);
  const goalPct =
    goal && goal.targetDates > 0
      ? Math.min(100, Math.round((goal.datesDone / goal.targetDates) * 100))
      : null;
  const stats = [
    {
      key: "sent",
      value: summary.week.sent,
      Icon: Icons.MessageCircle,
      color: "bg-peach text-on-tint",
    },
    {
      key: "likes",
      value: summary.week.likes,
      Icon: Icons.Heart,
      color: "bg-muted text-foreground",
    },
    {
      key: "dates",
      value: summary.week.dates,
      Icon: Icons.CalendarCheck,
      color: "bg-success/10 text-success",
    },
  ] as const;
  const activity = dailyActivity(snapshot.activity, now);
  return (
    <>
      <UserOrganizationInvitationsBanner />
      {header}

      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(270px,0.49fr)]">
        <Card className="order-2 min-w-0 overflow-hidden rounded-2xl lg:order-1">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0 border-b p-4 sm:px-6 sm:py-5">
            <CardTitle className="text-base font-semibold">
              {t("user.yovlo.activity.period")}
            </CardTitle>
            <Badge variant="secondary" className="rounded-md font-normal">
              <LocalTime value={now - 6 * 86_400_000} kind="day" /> –{" "}
              <LocalTime value={now} kind="day" />
            </Badge>
          </CardHeader>
          <ul className="grid grid-cols-3 divide-x border-b rtl:divide-x-reverse">
            {stats.map(({ key, value, Icon, color }) => (
              <li key={key} className="min-w-0 p-3 sm:px-6 sm:py-4">
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-muted-foreground text-xs leading-tight font-medium sm:text-sm">
                    {t(`user.yovlo.stats.${key}.title`)}
                  </span>
                  <span
                    className={`flex size-7 shrink-0 items-center justify-center rounded-lg sm:size-8 ${color}`}
                  >
                    <Icon className="size-4" aria-hidden />
                  </span>
                </div>
                <span className="mt-2 block text-[26px] leading-tight font-semibold tracking-tight tabular-nums sm:text-[34px]">
                  {number.format(value)}
                </span>
                <span className="sr-only">
                  {t(`user.yovlo.stats.${key}.description`)}
                </span>
              </li>
            ))}
          </ul>
          <CardHeader className="gap-1 space-y-0 p-4 sm:px-6 sm:py-5">
            <CardTitle className="text-sm font-semibold">
              {t("user.yovlo.activity.chart")}
            </CardTitle>
            <CardDescription className="sr-only">
              {t("user.yovlo.activity.description")}
            </CardDescription>
          </CardHeader>
          <CardContent className="min-w-0 px-3 pb-4 sm:px-6 sm:pb-6">
            <ActivityChart
              title={t("user.yovlo.activity.chart")}
              data={activity}
              filterLabel={t("user.yovlo.activity.all")}
              series={[
                {
                  key: "sent",
                  label: t("user.yovlo.stats.sent.title"),
                  color: "var(--primary)",
                },
                {
                  key: "likes",
                  label: t("user.yovlo.stats.likes.title"),
                  color: "light-dark(#b86c4f, #e6a583)",
                },
                {
                  key: "dates",
                  label: t("user.yovlo.stats.dates.title"),
                  color: "var(--success)",
                },
              ]}
            />
          </CardContent>
        </Card>
        <div className="order-1 grid min-w-0 items-start gap-3 sm:grid-cols-2 lg:order-2 lg:grid-cols-1">
          <Card className="min-w-0 rounded-2xl border-transparent bg-[#282529] text-white">
            <CardHeader className="gap-3 space-y-0 p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <Icons.Target className="size-4 shrink-0" aria-hidden />
                <h2 className="text-sm font-semibold">
                  {goal
                    ? t("user.yovlo.goal.title")
                    : t("user.yovlo.goal.total")}
                </h2>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <span
                  dir="ltr"
                  className="text-[40px] leading-none font-semibold tracking-tight tabular-nums"
                >
                  {goalValue}
                </span>
                {goalPct !== null && (
                  <span className="text-xs font-medium tabular-nums">
                    {number.format(goalPct)}%
                  </span>
                )}
              </div>
              {goalPct !== null && (
                <Progress
                  className="[&_[data-slot=progress-indicator]]:bg-[#f6bd98] [&_[data-slot=progress-track]]:bg-white/20"
                  aria-label={t("user.yovlo.stats.goal.description")}
                  value={goalPct}
                />
              )}
              <p className="text-xs leading-snug">
                {goal ? (
                  <LocalTime
                    value={goal.deadline}
                    kind="day"
                    label="deadline"
                  />
                ) : (
                  t("user.yovlo.goal.noGoal")
                )}
              </p>
            </CardHeader>
          </Card>
          <Card className="min-w-0 rounded-xl">
            <CardHeader className="gap-1 space-y-0 p-4 pb-2 sm:p-5 sm:pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm font-semibold">
                  {t("user.yovlo.upcoming.title")}
                </CardTitle>
                <Badge variant="secondary">
                  {number.format(summary.upcoming.length)}
                </Badge>
              </div>
              <CardDescription className="text-xs">
                {t("user.yovlo.upcoming.description")}
              </CardDescription>
            </CardHeader>
            {summary.upcoming.length ? (
              <ul className="max-h-60 divide-y overflow-y-auto px-4 pb-2 sm:px-5">
                {summary.upcoming.map((date, index) => (
                  <li
                    key={`${date.at}-${date.when}-${index}`}
                    className="flex items-center gap-2.5 py-3"
                  >
                    <span className="bg-muted text-foreground flex size-8 shrink-0 items-center justify-center rounded-lg">
                      <Icons.CalendarHeart className="size-4" aria-hidden />
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="text-sm leading-snug font-medium">
                        {date.when && <LocalTime value={date.when} />}
                      </span>
                      <span
                        className={`text-xs font-medium ${date.stage === "confirmed" ? "text-success" : "text-muted-foreground"}`}
                      >
                        {t(
                          date.stage === "confirmed"
                            ? "user.yovlo.upcoming.confirmed"
                            : "user.yovlo.upcoming.proposed",
                        )}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <CardContent className="text-muted-foreground flex items-center gap-2 px-4 pt-2 pb-4 text-sm">
                <Icons.CalendarHeart aria-hidden className="size-4 shrink-0" />
                {t("user.yovlo.upcoming.empty")}
              </CardContent>
            )}
          </Card>
        </div>
      </div>
      <YovloTrend
        weeks={weeklyConfirmed(snapshot.dates, now)}
        isPremium={cloud.cloudAi}
      />
    </>
  );
}
