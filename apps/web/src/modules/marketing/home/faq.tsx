import { isPlusOnSale } from "@workspace/billing";
import { Icons } from "@workspace/ui-web/icons";

import { pathsConfig } from "~/config/paths";
import { getTranslation } from "~/lib/i18n";
import { TurboLink } from "~/modules/common/turbo-link";
import { faqQuestions, getFaqAnswer } from "~/modules/marketing/home/content";
import {
  HomeSection,
  rail,
  RailTitle,
  textLink,
} from "~/modules/marketing/home/layout";

export const Faq = async () => {
  const { t } = await getTranslation({ ns: "marketing" });

  return (
    <HomeSection id="faq">
      <div className={rail}>
        <div className="flex flex-col items-start">
          <RailTitle>{t("faq.title")}</RailTitle>
          <p className="text-muted-foreground mt-4 text-pretty">
            {t("faq.description")}
          </p>
          <TurboLink
            href={pathsConfig.marketing.pricing}
            className={`${textLink} mt-2`}
          >
            {t("faq.cta")}
          </TurboLink>
          <TurboLink href={pathsConfig.marketing.safety} className={textLink}>
            {t("safety.faqLink")}
          </TurboLink>
        </div>

        {/* Native <details>: opens and closes with no JavaScript (#290). */}
        <div className="divide-y self-start border-y">
          {faqQuestions.map((key) => (
            <details key={key} className="group">
              <summary className="focus-visible:ring-ring/50 flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 rounded-md py-4 text-start text-[17px] font-bold outline-none hover:underline focus-visible:ring-[3px] md:text-lg [&::-webkit-details-marker]:hidden">
                {t(`faq.question.${key}.question`)}
                <Icons.ChevronDown
                  aria-hidden="true"
                  className="text-muted-foreground size-5 shrink-0 transition-transform group-open:rotate-180"
                />
              </summary>
              <p className="text-muted-foreground max-w-[38em] pb-5 text-[17px] leading-[1.55] text-pretty">
                {t(getFaqAnswer(key, isPlusOnSale()))}
              </p>
            </details>
          ))}
        </div>
      </div>
    </HomeSection>
  );
};
