import { buttonVariants } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { getTranslation } from "~/lib/i18n";
import { getMetadata } from "~/lib/metadata";
import {
  Section,
  SectionBadge,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "~/modules/marketing/layout/section";

export const generateMetadata = getMetadata({
  title: "marketing:welcome.label",
  description: "marketing:welcome.description",
});

const TINDER_URL = "https://tinder.com/app/recs";
const steps = ["open", "panel", "actions"] as const;

export default async function WelcomePage() {
  const { t } = await getTranslation({ ns: "marketing" });
  return (
    <Section>
      <SectionHeader>
        <SectionBadge>{t("welcome.label")}</SectionBadge>
        <SectionTitle as="h1">{t("welcome.title")}</SectionTitle>
        <SectionDescription>{t("welcome.description")}</SectionDescription>
      </SectionHeader>

      <ol className="flex w-full max-w-lg list-decimal flex-col gap-3 ps-6 text-base">
        {steps.map((step) => (
          <li key={step}>{t(`welcome.steps.${step}`)}</li>
        ))}
      </ol>

      <p className="text-muted-foreground max-w-lg text-center text-sm">
        {t("welcome.privacy")}
      </p>

      <a
        href={TINDER_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonVariants()}
      >
        {t("welcome.cta")}
        <Icons.ArrowRight className="ms-1 size-4 rtl:rotate-180" />
      </a>
    </Section>
  );
}
