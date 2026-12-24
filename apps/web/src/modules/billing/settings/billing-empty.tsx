"use client";

import {
  BillingPlan,
  isPlusOnSale,
  SubscriptionStatus,
} from "@workspace/billing";
import { useTranslation } from "@workspace/i18n";
import { Badge } from "@workspace/ui-web/badge";
import { buttonVariants } from "@workspace/ui-web/button";
import {
  Card,
  CardHeader,
  CardContent,
  CardTitle,
  CardDescription,
} from "@workspace/ui-web/card";
import { Icons } from "@workspace/ui-web/icons";

import { pathsConfig } from "~/config/paths";
import { FeaturesList } from "~/modules/billing/features-list";
import { TurboLink } from "~/modules/common/turbo-link";

export const BillingEmpty = ({
  comparePlans = false,
}: {
  comparePlans?: boolean;
}) => {
  const { t } = useTranslation(["common", "billing", "dashboard"]);
  return (
    <div
      className={
        comparePlans
          ? "grid min-w-0 gap-3 lg:grid-cols-2"
          : "grid max-w-3xl min-w-0 gap-3"
      }
    >
      <Card className="flex min-w-0 flex-col rounded-xl">
        <CardHeader className="gap-2 space-y-0 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardDescription>{t("settings.yourPlan.title")}</CardDescription>
            <Badge variant="success" className="rounded-md">
              {t(`subscription.status.${SubscriptionStatus.ACTIVE}`)}
            </Badge>
          </div>
          <CardTitle className="text-2xl font-semibold">
            {t(`plan.${BillingPlan.FREE}.name`)}
          </CardTitle>
          <CardDescription>
            {t(`plan.${BillingPlan.FREE}.description`)}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col gap-4 border-t p-5">
          <FeaturesList
            planId={BillingPlan.FREE}
            className="grid-cols-1 gap-3"
          />
          {!comparePlans && isPlusOnSale() && (
            <TurboLink
              href={pathsConfig.marketing.pricing}
              className={buttonVariants({ variant: "outline" })}
            >
              {t("upgrade")}
              <Icons.ArrowUpRight aria-hidden className="size-4" />
            </TurboLink>
          )}
        </CardContent>
      </Card>
      {comparePlans && (
        <Card className="border-primary/25 flex min-w-0 flex-col rounded-xl">
          <CardHeader className="bg-peach text-on-tint gap-2 space-y-0 rounded-t-xl p-5">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Icons.Sparkles className="size-4" aria-hidden />
              {isPlusOnSale() ? t("upgrade") : t("billing:comingLater")}
            </div>
            <CardTitle className="text-2xl font-semibold">
              {t(`plan.${BillingPlan.PREMIUM}.name`)}
            </CardTitle>
            <CardDescription className="text-on-tint">
              {t(`plan.${BillingPlan.PREMIUM}.description`)}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col gap-4 p-5">
            <FeaturesList
              planId={BillingPlan.PREMIUM}
              excludePlanId={BillingPlan.FREE}
              className="grid-cols-1 gap-3"
            />
            <div className="flex items-start gap-2 text-sm">
              <Icons.Check className="size-4.5 shrink-0" aria-hidden />
              {t("dashboard:user.yovlo.trend.description", { weeks: 8 })}
            </div>
            <TurboLink
              href={pathsConfig.marketing.pricing}
              className={buttonVariants({ className: "mt-auto w-full" })}
            >
              {t("billing:pricing.label")}
              <Icons.ArrowUpRight aria-hidden className="size-4" />
            </TurboLink>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
