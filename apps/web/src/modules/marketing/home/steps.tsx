import Image from "next/image";

import { cn } from "@workspace/ui";

import { getTranslation } from "~/lib/i18n";
import { panelCapture, steps } from "~/modules/marketing/home/content";
import {
  Section,
  SectionBadge,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "~/modules/marketing/layout/section";

export const Steps = async () => {
  const { t } = await getTranslation({ ns: "marketing" });

  return (
    <Section id="how-it-works">
      <SectionHeader>
        <SectionBadge>{t("steps.label")}</SectionBadge>
        <SectionTitle>{t("steps.title")}</SectionTitle>
        <SectionDescription>{t("steps.description")}</SectionDescription>
      </SectionHeader>

      <ol className="grid w-full grid-cols-1 gap-10 md:grid-cols-3 md:gap-6 lg:gap-8">
        {steps.map(({ key, image, anchor }, index) => (
          <li key={key} className="flex flex-col gap-5">
            <div className="bg-card relative aspect-[4/5] w-full overflow-hidden rounded-xl border">
              <Image
                src={image}
                alt={t(`steps.step.${key}.alt`)}
                width={panelCapture.width}
                height={panelCapture.height}
                sizes="(max-width: 768px) 90vw, 360px"
                className={cn(
                  "absolute inset-x-0 h-auto w-full",
                  "top-0",
                  anchor === "draft" && "-translate-y-[23%]",
                )}
              />
            </div>
            <div className="flex gap-4">
              <span
                aria-hidden="true"
                className="text-primary bg-primary/10 flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums"
              >
                {index + 1}
              </span>
              <div className="flex flex-col gap-1.5">
                <h3 className="text-lg leading-tight font-semibold">
                  {t(`steps.step.${key}.title`)}
                </h3>
                <p className="text-muted-foreground text-pretty">
                  {t(`steps.step.${key}.body`)}
                </p>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
};
