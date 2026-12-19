import { Suspense } from "react";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@workspace/ui-web/accordion";
import { buttonVariants } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { pathsConfig } from "~/config/paths";
import { getTranslation } from "~/lib/i18n";
import { TurboLink } from "~/modules/common/turbo-link";
import { faqQuestions } from "~/modules/marketing/home/content";
import {
  Section,
  SectionHeader,
  SectionBadge,
  SectionTitle,
  SectionDescription,
} from "~/modules/marketing/layout/section";

export const Faq = async () => {
  const { t } = await getTranslation({ ns: "marketing" });

  return (
    <Section id="faq" className="gap-12 lg:flex-row lg:items-start lg:gap-16">
      <SectionHeader className="grow basis-0 lg:items-start">
        <SectionBadge>{t("faq.label")}</SectionBadge>
        <SectionTitle className="lg:text-start">{t("faq.title")}</SectionTitle>
        <SectionDescription className="lg:text-start">
          {t("faq.description")}
        </SectionDescription>

        <TurboLink
          href={pathsConfig.marketing.contact}
          className={buttonVariants({
            variant: "outline",
          })}
        >
          {t("faq.cta")}
          <Icons.ArrowRight className="ms-1 size-4 rtl:rotate-180" />
        </TurboLink>
        <TurboLink
          href={pathsConfig.marketing.safety}
          className="text-muted-foreground hover:text-foreground text-sm underline underline-offset-4"
        >
          {t("safety.faqLink")}
        </TurboLink>
      </SectionHeader>

      <Suspense>
        <Accordion multiple className="grow basis-0">
          {faqQuestions.map((key) => (
            <AccordionItem key={key} value={key}>
              <AccordionTrigger className="text-base">
                {t(`faq.question.${key}.question`)}
              </AccordionTrigger>
              <AccordionContent className="text-base">
                {t(`faq.question.${key}.answer`)}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Suspense>
    </Section>
  );
};
