import { isPlusOnSale } from "@workspace/billing";
import { buttonVariants } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { pathsConfig } from "~/config/paths";
import { getTranslation } from "~/lib/i18n";
import { TurboLink } from "~/modules/common/turbo-link";
import {
  Section,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "~/modules/marketing/layout/section";

const plans = ["free", "premium"] as const;

/**
 * Server-rendered plan summary for the landing page. The interactive pricing
 * (regional prices, intervals, checkout) lives on /pricing, so the landing
 * page ships none of its JavaScript (#290).
 */
export const PricingSummary = async () => {
  const { t } = await getTranslation({ ns: ["billing", "marketing"] });

  return (
    <Section id="pricing" className="gap-10 sm:gap-12">
      <SectionHeader>
        <SectionTitle>{t("billing:pricing.title")}</SectionTitle>
        <SectionDescription>
          {t(
            isPlusOnSale()
              ? "billing:pricing.description"
              : "billing:pricing.descriptionFree",
          )}
        </SectionDescription>
      </SectionHeader>

      <ul className="grid w-full max-w-4xl grid-cols-1 gap-4 md:grid-cols-2">
        {plans.map((plan) => (
          <li
            key={plan}
            className="flex flex-col gap-2 rounded-2xl border p-6 text-start"
          >
            <h3 className="text-xl font-semibold">
              {t(`billing:plan.${plan}.name`)}
            </h3>
            <p className="text-muted-foreground text-pretty">
              {t(`billing:plan.${plan}.description`)}
            </p>
          </li>
        ))}
      </ul>

      <TurboLink
        href={pathsConfig.marketing.pricing}
        className={buttonVariants({ variant: "outline" })}
      >
        {t("marketing:pricingSummary.link")}
        <Icons.ArrowRight
          aria-hidden="true"
          className="ms-1 size-4 rtl:rotate-180"
        />
      </TurboLink>
    </Section>
  );
};
