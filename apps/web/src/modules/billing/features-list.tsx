import { findPlanById } from "@workspace/billing";
import { isKey, useTranslation } from "@workspace/i18n";
import { cn } from "@workspace/ui";
import { Icons } from "@workspace/ui-web/icons";

import type { BillingPlan } from "@workspace/billing";

export const FeaturesList = ({
  planId,
  className,
  excludePlanId,
}: {
  planId: BillingPlan;
  className?: string;
  excludePlanId?: BillingPlan;
}) => {
  const { t, i18n } = useTranslation("billing");

  const plan = findPlanById(planId);
  const excluded = excludePlanId
    ? (findPlanById(excludePlanId)?.features ?? [])
    : [];

  if (!plan) {
    return null;
  }

  return (
    <div className={cn("grid grid-cols-2 gap-2", className)}>
      {plan.features
        .filter((feature) => !excluded.includes(feature))
        .map((feature) => {
          const featureKey = `feature.${feature
            .toLowerCase()
            .replace(/_([a-z])/g, (_, letter: string) =>
              letter.toUpperCase(),
            )}`;
          return (
            <div key={feature} className="flex items-start justify-start gap-2">
              <Icons.Check className="size-4.5 shrink-0" />
              <span className="text-sm">
                {isKey(featureKey, i18n, "billing")
                  ? t(featureKey)
                  : featureKey}
              </span>
            </div>
          );
        })}
    </div>
  );
};
