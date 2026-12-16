import { redirect } from "next/navigation";

import { handle } from "@workspace/api/utils";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@workspace/ui-web/card";
import { Icons } from "@workspace/ui-web/icons";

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
import { SwayEmpty } from "~/modules/sway/empty";
import { summarize, weeklyConfirmed } from "~/modules/sway/summary";
import { SwayTrend } from "~/modules/sway/trend";

export const generateMetadata = getMetadata({
  title: "common:home",
  description: "dashboard:user.sway.description",
});

const currentTime = () => Date.now();

export default async function UserPage() {
  const session = await getSession();

  if (!session?.user) {
    return redirect(pathsConfig.auth.login);
  }

  const { t, i18n } = await getTranslation({ ns: ["dashboard", "common"] });
  const snapshot = await handle(api.sway.sync.$get)();
  const number = new Intl.NumberFormat(i18n.language);

  const header = (
    <DashboardHeader>
      <div className="flex flex-col gap-1">
        <DashboardHeaderTitle>{t("user.sway.title")}</DashboardHeaderTitle>
        <DashboardHeaderDescription>
          {t("user.sway.description")}
        </DashboardHeaderDescription>
      </div>
    </DashboardHeader>
  );

  if (!snapshot) {
    return (
      <>
        <UserOrganizationInvitationsBanner />
        {header}
        <SwayEmpty />
      </>
    );
  }

  const cloud = await handle(api.sway.cloud.$get)();
  const now = currentTime();
  const summary = summarize(snapshot, now);
  const dateTime = new Intl.DateTimeFormat(i18n.language, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

  const stats = [
    {
      key: "goal",
      value: summary.goal
        ? `${number.format(summary.goal.datesDone)} / ${number.format(summary.goal.targetDates)}`
        : number.format(summary.confirmed),
    },
    { key: "sent", value: number.format(summary.week.sent) },
    { key: "likes", value: number.format(summary.week.likes) },
    { key: "dates", value: number.format(summary.week.dates) },
  ] as const;

  return (
    <>
      <UserOrganizationInvitationsBanner />
      {header}

      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ key, value }) => (
          <li key={key}>
            <Card className="h-full justify-between">
              <CardHeader>
                <CardTitle>{t(`user.sway.stats.${key}.title`)}</CardTitle>
                <CardDescription>
                  {t(`user.sway.stats.${key}.description`)}
                </CardDescription>
              </CardHeader>
              <CardFooter>
                <span className="font-mono text-4xl font-bold tracking-tight">
                  {value}
                </span>
              </CardFooter>
            </Card>
          </li>
        ))}
      </ul>

      <SwayTrend
        weeks={weeklyConfirmed(snapshot.dates, now)}
        isPremium={cloud.cloudAi}
      />

      <Card>
        <CardHeader>
          <CardTitle>{t("user.sway.upcoming.title")}</CardTitle>
          <CardDescription>
            {summary.upcoming.length
              ? t("user.sway.upcoming.description")
              : t("user.sway.upcoming.empty")}
          </CardDescription>
        </CardHeader>
        {summary.upcoming.length ? (
          <ul className="flex flex-col gap-3 px-6 pb-6">
            {summary.upcoming.map((date) => (
              <li
                key={`${date.at}-${date.when}`}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm"
              >
                <span className="flex items-center gap-2 font-medium">
                  <Icons.CalendarHeart className="text-primary size-4" />
                  {dateTime.format(new Date(date.when ?? ""))}
                </span>
                {date.stage === "confirmed" ? (
                  <span className="text-success text-xs font-medium">
                    {t("user.sway.upcoming.confirmed")}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
      </Card>

      <p className="text-muted-foreground text-xs">
        {t("user.sway.syncedAt", {
          date: dateTime.format(new Date(snapshot.syncedAt)),
        })}
      </p>
    </>
  );
}
