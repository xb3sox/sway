"use client";

import { useQuery } from "@tanstack/react-query";

import { getFilteredPlans, toRegionalPlans } from "@workspace/billing";
import { Trans, useTranslation } from "@workspace/i18n";
import { Skeleton } from "@workspace/ui-web/skeleton";

import { billing } from "~/modules/billing/lib/api";
import { usePricingControls } from "~/modules/billing/pricing/controls";
import { Section, SectionHeader } from "~/modules/marketing/layout/section";

import { BillingFaq } from "./faq/faq";
import { PricingHeader } from "./layout/header";
import { Plans, PlansSkeleton } from "./plans/plans";

export const Pricing = () => {
  const { t } = useTranslation("billing");
  const controls = usePricingControls((c) => c.controls);

  const filters = {
    ...controls,
    hidden: false,
  };
  const region = useQuery(billing.queries.region.get());
  const plans = getFilteredPlans(filters);
  const filteredPlans = region.data?.regional ? toRegionalPlans(plans) : plans;

  return (
    <Section id="pricing" className="gap-10 sm:gap-12 md:gap-16 lg:gap-20">
      <PricingHeader />
      <Plans plans={filteredPlans} />

      <p className="text-muted-foreground max-w-md text-center text-sm">
        <Trans t={t} i18nKey="pricing.disclaimer" ns="billing" />
      </p>

      <BillingFaq />
    </Section>
  );
};

export const PricingSkeleton = () => {
  return (
    <Section id="pricing" className="gap-10 sm:gap-12 md:gap-16 lg:gap-20">
      <SectionHeader className="flex flex-col items-center justify-center gap-3">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="mt-4 h-12 w-72" />
        <Skeleton className="h-8 w-96" />
      </SectionHeader>
      <PlansSkeleton />
    </Section>
  );
};
