import Image from "next/image";

import { cn } from "@workspace/ui";
import { Icons } from "@workspace/ui-web/icons";

import { getTranslation } from "~/lib/i18n";
import { aiOptions, panelCapture } from "~/modules/marketing/home/content";
import {
  Section,
  SectionBadge,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "~/modules/marketing/layout/section";

import type { ComponentProps, ReactNode } from "react";

export const Features = async () => {
  const { t } = await getTranslation({ ns: "marketing" });

  return (
    <Section id="features">
      <SectionHeader>
        <SectionBadge>{t("features.label")}</SectionBadge>
        <SectionTitle>{t("features.title")}</SectionTitle>
        <SectionDescription>{t("features.description")}</SectionDescription>
      </SectionHeader>

      <div className="grid w-full grid-cols-1 gap-4 md:grid-cols-3 md:gap-5">
        <Cell title={t("inside.voice.title")} body={t("inside.voice.body")}>
          <ul aria-hidden="true" className="flex flex-wrap gap-2">
            <Chip>
              <Icons.Send className="size-3.5" />
              {t("inside.voice.chips.edit")}
            </Chip>
            <Chip>
              <Icons.RefreshCw className="size-3.5" />
              {t("inside.voice.chips.regenerate")}
            </Chip>
            <Chip className="border-primary/40 text-foreground">
              <Icons.ThumbsDown className="text-primary size-3.5" />
              {t("inside.voice.chips.notLikeMe")}
            </Chip>
          </ul>
        </Cell>

        <Cell title={t("inside.modes.title")} body={t("inside.modes.body")}>
          <div aria-hidden="true" className="flex flex-col gap-2">
            <div className="bg-muted grid grid-cols-2 gap-1 rounded-lg p-1 text-sm font-medium">
              <span className="bg-primary text-primary-foreground flex items-center justify-center gap-1.5 rounded-md py-1.5">
                <Icons.Sparkles className="size-3.5" />
                {t("inside.modes.copilot")}
              </span>
              <span className="text-muted-foreground flex items-center justify-center gap-1.5 py-1.5">
                <Icons.Bot className="size-3.5" />
                {t("inside.modes.autopilot")}
              </span>
            </div>
            <ul className="flex flex-wrap gap-2">
              <Chip>{t("inside.modes.cancel")}</Chip>
              <Chip>
                <Icons.Pause className="size-3.5" />
                {t("inside.modes.pause")}
              </Chip>
            </ul>
          </div>
        </Cell>

        <Cell title={t("inside.ai.title")} body={t("inside.ai.body")}>
          <ul aria-hidden="true" className="flex flex-wrap gap-2">
            {aiOptions.map((option) => (
              <Chip key={option}>{t(`inside.ai.options.${option}`)}</Chip>
            ))}
          </ul>
        </Cell>

        <article className="bg-card grid grid-cols-1 items-center gap-6 overflow-hidden rounded-xl border p-6 md:col-span-3 md:grid-cols-2 md:gap-10 md:p-8 md:pb-0">
          <div className="flex flex-col gap-2 md:pb-8">
            <h3 className="text-lg leading-tight font-semibold">
              {t("inside.language.title")}
            </h3>
            <p className="text-muted-foreground max-w-md text-pretty">
              {t("inside.language.body")}
            </p>
          </div>
          <div className="bg-background relative mx-auto aspect-[5/4] w-full max-w-sm overflow-hidden rounded-t-xl border border-b-0">
            <Image
              src="/images/panel/today-ar.png"
              alt={t("inside.language.alt")}
              width={panelCapture.width}
              height={panelCapture.height}
              sizes="(max-width: 768px) 90vw, 384px"
              className="absolute inset-x-0 top-0 h-auto w-full"
            />
          </div>
        </article>
      </div>
    </Section>
  );
};

const Cell = ({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children: ReactNode;
}) => (
  <article className="bg-card flex flex-col justify-between gap-8 rounded-xl border p-6">
    <div className="flex flex-col gap-2">
      <h3 className="text-lg leading-tight font-semibold">{title}</h3>
      <p className="text-muted-foreground text-pretty">{body}</p>
    </div>
    {children}
  </article>
);

const Chip = ({ className, ...props }: ComponentProps<"li">) => (
  <li
    {...props}
    className={cn(
      "text-muted-foreground bg-background inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm",
      className,
    )}
  />
);
