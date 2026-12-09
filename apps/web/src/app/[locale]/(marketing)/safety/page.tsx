import { buttonVariants } from "@workspace/ui-web/button";

import { pathsConfig } from "~/config/paths";
import { getTranslation } from "~/lib/i18n";
import { getMetadata } from "~/lib/metadata";
import { TurboLink } from "~/modules/common/turbo-link";
import {
  Section,
  SectionBadge,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "~/modules/marketing/layout/section";
import { safetySections } from "~/modules/marketing/safety/content";

export const generateMetadata = getMetadata({
  title: "marketing:safety.title",
  description: "marketing:safety.description",
});

export default async function SafetyPage() {
  const { t } = await getTranslation({ ns: "marketing" });
  return (
    <Section>
      <SectionHeader>
        <SectionBadge>{t("safety.label")}</SectionBadge>
        <SectionTitle as="h1">{t("safety.title")}</SectionTitle>
        <SectionDescription>{t("safety.description")}</SectionDescription>
      </SectionHeader>

      <div className="flex w-full max-w-2xl flex-col gap-8">
        {safetySections.map((key) => (
          <section key={key} className="flex flex-col gap-2">
            <h2 className="text-xl font-semibold">
              {t(`safety.${key}.title`)}
            </h2>
            <p className="text-muted-foreground text-pretty">
              {t(`safety.${key}.body`)}
            </p>
          </section>
        ))}

        <TurboLink
          href={pathsConfig.marketing.contact}
          className={buttonVariants({
            variant: "outline",
            className: "self-start",
          })}
        >
          {t("safety.report.cta")}
        </TurboLink>
      </div>
    </Section>
  );
}
