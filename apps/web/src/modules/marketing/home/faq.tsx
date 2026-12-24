import { isPlusOnSale } from "@workspace/billing";
import { buttonVariants } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { pathsConfig } from "~/config/paths";
import { getTranslation } from "~/lib/i18n";
import { TurboLink } from "~/modules/common/turbo-link";
import { faqQuestions, getFaqAnswer } from "~/modules/marketing/home/content";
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
          href={pathsConfig.marketing.pricing}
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

      {/* Native <details>: opens and closes with no JavaScript (#290). */}
      <div className="flex w-full grow basis-0 flex-col">
        {faqQuestions.map((key) => (
          <details key={key} className="group not-last:border-b">
            <summary className="focus-visible:ring-ring/50 flex cursor-pointer list-none items-center justify-between gap-4 rounded-md py-4 text-start text-base font-medium outline-none hover:underline focus-visible:ring-[3px] [&::-webkit-details-marker]:hidden">
              {t(`faq.question.${key}.question`)}
              <Icons.ChevronDown
                aria-hidden="true"
                className="text-muted-foreground size-4 shrink-0 transition-transform group-open:rotate-180"
              />
            </summary>
            <p className="pb-4 text-base">
              {t(getFaqAnswer(key, isPlusOnSale()))}
            </p>
          </details>
        ))}
      </div>
    </Section>
  );
};
