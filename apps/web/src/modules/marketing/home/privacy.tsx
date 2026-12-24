import { pathsConfig } from "~/config/paths";
import { getTranslation } from "~/lib/i18n";
import { TurboLink } from "~/modules/common/turbo-link";
import { staysItems, switchedOnItems } from "~/modules/marketing/home/content";
import {
  HomeSection,
  rail,
  RailTitle,
  textLink,
} from "~/modules/marketing/home/layout";
import { Facts } from "~/modules/marketing/layout/facts";

export const Privacy = async () => {
  const { t } = await getTranslation({ ns: "marketing" });

  return (
    <HomeSection id="privacy">
      <div className={rail}>
        <div>
          <RailTitle>{t("dataFlow.title")}</RailTitle>
          <p className="text-muted-foreground mt-4 text-pretty">
            {t("dataFlow.description")}
          </p>
          <TurboLink
            href={pathsConfig.marketing.legal("privacy-policy")}
            className={`${textLink} mt-2`}
          >
            {t("dataFlow.link")}
          </TurboLink>
        </div>
        <Facts
          rows={[
            {
              title: t("dataFlow.stays.title"),
              body: staysItems.map((item) => t(`dataFlow.stays.items.${item}`)),
            },
            {
              title: t("dataFlow.ai"),
              body: [t("dataFlow.leaves.items.draft")],
            },
            {
              title: t("dataFlow.off"),
              body: switchedOnItems.map((item) =>
                t(`dataFlow.leaves.items.${item}`),
              ),
            },
            {
              title: t("dataFlow.never.title"),
              body: [t("dataFlow.never.body")],
            },
          ]}
        />
      </div>
    </HomeSection>
  );
};
