import { pathsConfig } from "~/config/paths";
import { getTranslation } from "~/lib/i18n";
import { TurboLink } from "~/modules/common/turbo-link";
import {
  HomeSection,
  rail,
  RailTitle,
  textLink,
} from "~/modules/marketing/home/layout";

/** The Tinder risk in large type, before anything that sounds like a promise. */
export const Safety = async () => {
  const { t } = await getTranslation({ ns: "marketing" });

  return (
    <HomeSection id="safety">
      <div className={rail}>
        <RailTitle>{t("limits.title")}</RailTitle>
        <div>
          <p className="text-[clamp(22px,2.4vw,34px)] leading-[1.34] font-medium tracking-[-0.02em] text-pretty rtl:leading-[1.6] rtl:tracking-normal">
            {t("limits.body")}
          </p>
          <p className="text-muted-foreground mt-6 max-w-[36em] text-[17px] leading-[1.55] text-pretty md:text-lg">
            {t("limits.control")}
          </p>
          <TurboLink
            href={pathsConfig.marketing.safety}
            className={`${textLink} mt-3`}
          >
            {t("limits.link")}
          </TurboLink>
        </div>
      </div>
    </HomeSection>
  );
};
