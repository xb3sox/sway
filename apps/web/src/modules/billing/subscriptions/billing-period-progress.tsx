import { useId } from "react";

import { getBillingPeriod } from "@workspace/billing";
import { useTranslation } from "@workspace/i18n";
import { intlLocale } from "@workspace/shared/utils";
import { Progress } from "@workspace/ui-web/progress";

import type { Subscription } from "@workspace/billing";

interface BillingPeriodProgressProps {
  subscription: Subscription;
}

export const BillingPeriodProgress = ({
  subscription,
}: BillingPeriodProgressProps) => {
  const { t, i18n } = useTranslation(["common", "billing"]);
  const labelId = useId();

  const { progress, daysRemaining, trial, startsAt, endsAt } =
    getBillingPeriod(subscription);

  const dateFormat = new Intl.DateTimeFormat(intlLocale(i18n.language), {
    day: "numeric",
    month: "short",
  });
  const formatDate = (date?: Date | null) =>
    date ? dateFormat.format(new Date(date)) : null;

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <span id={labelId} className="text-xs sm:text-sm">
          {trial ? t("trial.label") : t("currentBillingCycle")}
        </span>
        <span className="text-muted-foreground text-xs sm:text-sm">
          {t("daysRemaining", { count: daysRemaining })}
        </span>
      </div>
      <Progress
        aria-labelledby={labelId}
        locale={i18n.language}
        value={Math.min(Math.max(progress, 0), 100)}
      />
      <div className="flex items-center justify-between gap-2">
        <span className="text-muted-foreground text-xs">
          {formatDate(startsAt)}
        </span>
        <span className="text-muted-foreground text-xs">
          {formatDate(endsAt)}
        </span>
      </div>
    </div>
  );
};
