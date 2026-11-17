import React from "react";

import { cn } from "@workspace/ui";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui-web/card";

import { getTranslation } from "~/lib/i18n";
import { ThemedImage } from "~/modules/common/themed-image";
import {
  Section,
  SectionBadge,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "~/modules/marketing/layout/section";

const Wrapper = ({
  className,
  ...props
}: React.ComponentProps<typeof Card>) => {
  return (
    <Card
      className={cn(
        "group/card dark:hover:bg-input/60 hover:bg-accent/50 @container/card relative flex h-full flex-col items-start justify-between overflow-hidden",
        className,
      )}
      {...props}
    />
  );
};

const Mobile = async () => {
  const { t } = await getTranslation({ ns: "marketing" });
  return (
    <Wrapper className="row-start-2 gap-2 md:row-span-2 md:row-start-auto">
      <CardHeader>
        <CardTitle>{t("features.feature.mobile.title")}</CardTitle>
        <CardDescription>
          {t("features.feature.mobile.description")}
        </CardDescription>
      </CardHeader>

      <CardContent className="h-full min-h-[400px] w-full pb-0">
        <div className="relative h-full w-full rounded-[7rem] shadow-[0_-15px_30px_-15px_rgba(0,0,0,0.3)]">
          <div className="pointer-events-none absolute top-0 left-0 flex h-full w-full flex-col gap-1.5 overflow-hidden select-none">
            <ThemedImage
              light="/images/features/mobile/light.webp"
              dark="/images/features/mobile/dark.webp"
              alt="Mobile"
              width={1290}
              height={2796}
              priority
            />
          </div>
        </div>
      </CardContent>
    </Wrapper>
  );
};

const Extension = async () => {
  const { t } = await getTranslation({ ns: "marketing" });

  return (
    <Wrapper className="flex gap-2 md:col-span-2 md:flex-row">
      <CardHeader className="flex-1">
        <CardTitle>{t("features.feature.extension.title")}</CardTitle>
        <CardDescription>
          {t("features.feature.extension.description")}
        </CardDescription>
      </CardHeader>

      <CardContent className="aspect-square h-full w-full flex-1 p-0 pl-6 md:aspect-auto md:pt-6">
        <div className="relative h-full w-full">
          <ThemedImage
            className="absolute top-0 right-0 rounded-ss-lg rounded-es-lg border-t border-l shadow-lg"
            light="/images/features/extension/light.webp"
            dark="/images/features/extension/dark.webp"
            alt="Extension"
            width={367}
            height={436}
          />
        </div>
      </CardContent>
    </Wrapper>
  );
};

const Core = async () => {
  const { t } = await getTranslation({ ns: "marketing" });
  return (
    <a
      href="https://www.turbostarter.dev"
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("features.feature.core.title")}
    >
      <Wrapper>
        <CardHeader>
          <CardTitle>{t("features.feature.core.title")}</CardTitle>
          <CardDescription>
            {t("features.feature.core.description")}
          </CardDescription>
        </CardHeader>

        <CardContent className="p-0 pr-6">
          <ThemedImage
            className="rounded-se-lg border-t border-r shadow-lg"
            light="/images/features/core/light.webp"
            dark="/images/features/core/dark.webp"
            alt="AI"
            width={2600}
            height={1700}
          />
        </CardContent>
      </Wrapper>
    </a>
  );
};

const AI = async () => {
  const { t } = await getTranslation({ ns: "marketing" });
  return (
    <a
      href="https://ai.turbostarter.dev"
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("features.feature.ai.title")}
    >
      <Wrapper>
        <CardHeader>
          <CardTitle>{t("features.feature.ai.title")}</CardTitle>
          <CardDescription>
            {t("features.feature.ai.description")}
          </CardDescription>
        </CardHeader>

        <CardContent className="p-0 pl-6">
          <ThemedImage
            className="rounded-ss-lg border-t border-l shadow-lg"
            light="/images/features/ai/light.webp"
            dark="/images/features/ai/dark.webp"
            alt="AI"
            width={2600}
            height={1700}
          />
        </CardContent>
      </Wrapper>
    </a>
  );
};

export const Features = async () => {
  const { t } = await getTranslation({ ns: "marketing" });
  return (
    <Section id="features">
      <SectionHeader>
        <SectionBadge>{t("features.label")}</SectionBadge>
        <SectionTitle>{t("features.title")}</SectionTitle>
        <SectionDescription>{t("features.description")}</SectionDescription>
      </SectionHeader>

      <div className="grid w-full grid-cols-1 gap-4 md:grid-cols-3 md:grid-rows-[repeat(2,1fr)] md:gap-5">
        <Core />
        <AI />
        <Mobile />
        <Extension />
      </div>
    </Section>
  );
};
