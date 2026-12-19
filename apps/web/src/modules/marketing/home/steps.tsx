import { Suspense } from "react";

import { getTranslation } from "~/lib/i18n";
import { StepsTour } from "~/modules/marketing/home/steps-tour";
import {
  Section,
  SectionBadge,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "~/modules/marketing/layout/section";

export const Steps = async () => {
  const { t } = await getTranslation({ ns: "marketing" });

  return (
    <Section id="how-it-works" className="gap-12 lg:gap-16">
      <SectionHeader>
        <SectionBadge>{t("steps.label")}</SectionBadge>
        <SectionTitle>{t("steps.title")}</SectionTitle>
        <SectionDescription>{t("steps.description")}</SectionDescription>
      </SectionHeader>

      <Suspense>
        <StepsTour />
      </Suspense>
    </Section>
  );
};
