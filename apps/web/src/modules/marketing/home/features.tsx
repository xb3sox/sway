import { Suspense } from "react";

import { cn } from "@workspace/ui";

import { getTranslation } from "~/lib/i18n";
import {
  AiVisual,
  DraftsVisual,
  LanguageVisual,
  ModesVisual,
} from "~/modules/marketing/home/visuals";
import {
  Section,
  SectionBadge,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "~/modules/marketing/layout/section";

import type { ReactNode } from "react";

export const Features = async () => {
  const { t } = await getTranslation({ ns: "marketing" });

  return (
    <Section id="features" className="gap-12 lg:gap-16">
      <SectionHeader>
        <SectionBadge>{t("features.label")}</SectionBadge>
        <SectionTitle>{t("features.title")}</SectionTitle>
        <SectionDescription>{t("features.description")}</SectionDescription>
      </SectionHeader>

      <div className="grid w-full max-w-6xl grid-cols-1 gap-4 md:grid-cols-6 md:gap-6">
        <Cell
          className="md:col-span-3"
          title={t("inside.voice.title")}
          body={t("inside.voice.body")}
        >
          <Suspense>
            <DraftsVisual />
          </Suspense>
        </Cell>

        <Cell
          className="md:col-span-3"
          title={t("inside.modes.title")}
          body={t("inside.modes.body")}
        >
          <Suspense>
            <ModesVisual />
          </Suspense>
        </Cell>

        <Cell
          className="md:col-span-2"
          title={t("inside.ai.title")}
          body={t("inside.ai.body")}
        >
          <Suspense>
            <AiVisual />
          </Suspense>
        </Cell>

        <article className="bg-card grid grid-cols-1 items-end gap-6 overflow-hidden rounded-2xl border p-6 pb-0 md:col-span-4 md:p-8 md:pb-0 lg:grid-cols-2">
          <div className="flex flex-col gap-2 self-start lg:pb-6">
            <h3 className="text-lg leading-tight font-semibold">
              {t("inside.language.title")}
            </h3>
            <p className="text-muted-foreground max-w-md text-pretty">
              {t("inside.language.body")}
            </p>
          </div>
          <Suspense>
            <LanguageVisual />
          </Suspense>
        </article>
      </div>
    </Section>
  );
};

const Cell = ({
  title,
  body,
  className,
  children,
}: {
  title: string;
  body: string;
  className?: string;
  children: ReactNode;
}) => (
  <article
    className={cn(
      "bg-card flex flex-col justify-between gap-6 rounded-2xl border p-6 md:p-8",
      className,
    )}
  >
    <div className="flex flex-col gap-2">
      <h3 className="text-lg leading-tight font-semibold">{title}</h3>
      <p className="text-muted-foreground text-pretty">{body}</p>
    </div>
    {children}
  </article>
);
