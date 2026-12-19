import { Suspense } from "react";

import { getLocale, getTranslation } from "~/lib/i18n";
import { heroScenes } from "~/modules/marketing/home/content";
import { HeroFrame } from "~/modules/marketing/home/hero-frame";
import {
  Section,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "~/modules/marketing/layout/section";

/** The real panel, docked beside the page it reads. */
export const ProductBand = async () => {
  const { t } = await getTranslation({ ns: "marketing" });
  const locale = await getLocale();

  return (
    <Section id="product">
      <SectionHeader>
        <SectionTitle>{t("band.title")}</SectionTitle>
        <SectionDescription>{t("band.description")}</SectionDescription>
      </SectionHeader>
      <div className="bg-peach/60 dark:bg-peach/40 w-full rounded-[2rem] p-4 sm:p-8 lg:p-12">
        <div className="mx-auto w-full max-w-3xl">
          <Suspense>
            <HeroFrame scenes={heroScenes(locale)} />
          </Suspense>
        </div>
      </div>
    </Section>
  );
};
