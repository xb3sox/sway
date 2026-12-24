import { isPlusOnSale } from "@workspace/billing";

import { pathsConfig } from "~/config/paths";
import { getTranslation } from "~/lib/i18n";
import { TurboLink } from "~/modules/common/turbo-link";
import {
  HomeSection,
  rail,
  RailTitle,
  textLink,
} from "~/modules/marketing/home/layout";

/**
 * Server-rendered price summary for the landing page. The interactive pricing
 * (regional prices, intervals, checkout) lives on /pricing, so the landing
 * page ships none of its JavaScript (#290).
 */
export const PricingSummary = async () => {
  const { t } = await getTranslation({ ns: ["billing", "marketing"] });

  return (
    <HomeSection id="pricing">
      <div className={rail}>
        <RailTitle>{t("marketing:announcement")}</RailTitle>
        <div className="grid max-w-[36em] justify-items-start gap-3.5 text-[17px] leading-[1.55] text-pretty md:text-lg">
          <p>{t("marketing:pricingSummary.body")}</p>
          <p>{t("marketing:pricingSummary.free")}</p>
          {isPlusOnSale() ? (
            <p>
              <b>{t("billing:plan.premium.name")}</b>{" "}
              {t("billing:plan.premium.description")}
            </p>
          ) : (
            <p className="text-muted-foreground">
              {t("marketing:pricingSummary.later")}
            </p>
          )}
          <TurboLink href={pathsConfig.marketing.pricing} className={textLink}>
            {t("marketing:pricingSummary.link")}
          </TurboLink>
        </div>
      </div>
    </HomeSection>
  );
};
