import Image from "next/image";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui-web/card";

import { getTranslation } from "~/lib/i18n";
import { features, panelCapture } from "~/modules/marketing/home/content";
import {
  Section,
  SectionBadge,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "~/modules/marketing/layout/section";

export const Features = async () => {
  const { t } = await getTranslation({ ns: "marketing" });
  return (
    <Section id="features">
      <SectionHeader>
        <SectionBadge>{t("features.label")}</SectionBadge>
        <SectionTitle>{t("features.title")}</SectionTitle>
        <SectionDescription>{t("features.description")}</SectionDescription>
      </SectionHeader>

      <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 md:gap-5 lg:grid-cols-4">
        {features.map(({ key, image }) => (
          <Card
            key={key}
            className="flex h-full flex-col justify-between gap-2 overflow-hidden pb-0"
          >
            <CardHeader>
              <CardTitle>{t(`features.feature.${key}.title`)}</CardTitle>
              <CardDescription>
                {t(`features.feature.${key}.description`)}
              </CardDescription>
            </CardHeader>

            <CardContent className="px-6 pb-0">
              <div className="bg-muted relative aspect-[4/5] w-full overflow-hidden rounded-t-xl border border-b-0">
                <Image
                  src={image}
                  alt={t(`features.feature.${key}.alt`)}
                  width={panelCapture.width}
                  height={panelCapture.height}
                  sizes="(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 300px"
                  className="absolute inset-x-0 top-0 h-auto w-full"
                />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </Section>
  );
};
