import { pathsConfig } from "~/config/paths";
import { getTranslation } from "~/lib/i18n";
import { getMetadata } from "~/lib/metadata";
import { TurboLink } from "~/modules/common/turbo-link";
import {
  HomeSection,
  HomeTitle,
  textLink,
} from "~/modules/marketing/home/layout";
import { Facts } from "~/modules/marketing/layout/facts";
import { safetySections } from "~/modules/marketing/safety/content";

export const generateMetadata = getMetadata({
  title: "marketing:safety.title",
  description: "marketing:safety.description",
});

export default async function SafetyPage() {
  const { t } = await getTranslation({ ns: "marketing" });
  return (
    <HomeSection className="grid gap-10 pt-12 md:gap-14 md:pt-20">
      <header className="grid items-end gap-x-[72px] gap-y-5 lg:grid-cols-2">
        <HomeTitle as="h1">{t("safety.title")}</HomeTitle>
        <p className="max-w-[32em] text-[17px] leading-[1.55] text-pretty md:text-lg">
          {t("safety.description")}
        </p>
      </header>
      <Facts
        as="h2"
        rows={safetySections.map((key) => ({
          title: t(`safety.${key}.title`),
          body: [t(`safety.${key}.body`)],
          action: key === "report" && (
            <TurboLink
              href={pathsConfig.marketing.contact}
              className={`${textLink} text-foreground justify-self-start`}
            >
              {t("safety.report.cta")}
            </TurboLink>
          ),
        }))}
      />
    </HomeSection>
  );
}
