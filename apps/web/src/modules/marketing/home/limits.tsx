import { buttonVariants } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { pathsConfig } from "~/config/paths";
import { getTranslation } from "~/lib/i18n";
import { TurboLink } from "~/modules/common/turbo-link";
import { guards } from "~/modules/marketing/home/content";
import { Section, SectionBadge } from "~/modules/marketing/layout/section";

const guardIcons = {
  copilot: Icons.Hand,
  cancel: Icons.RefreshCw,
  pause: Icons.Pause,
} as const;

export const Limits = async () => {
  const { t } = await getTranslation({ ns: "marketing" });

  return (
    <Section id="limits" className="gap-12 lg:gap-16">
      <div className="grid w-full max-w-5xl grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-16">
        <div className="flex flex-col items-start gap-5 md:p-6">
          <SectionBadge>
            <Icons.ShieldCheck
              aria-hidden="true"
              className="text-primary me-1.5 size-3.5"
            />
            {t("limits.label")}
          </SectionBadge>
          <h2 className="text-4xl leading-[1.05] font-bold tracking-[-0.03em] text-balance md:text-5xl rtl:leading-tight rtl:tracking-normal">
            {t("limits.title")}
          </h2>
          <p className="text-muted-foreground text-pretty lg:text-lg">
            {t("limits.body")}
          </p>
          <TurboLink
            href={pathsConfig.marketing.safety}
            className={buttonVariants({ variant: "outline" })}
          >
            {t("limits.link")}
            <Icons.ArrowRight
              aria-hidden="true"
              className="ms-1 size-4 rtl:rotate-180"
            />
          </TurboLink>
        </div>

        <ul className="flex flex-col divide-y rounded-2xl border">
          {guards.map((guard) => {
            const Icon = guardIcons[guard];
            return (
              <li key={guard} className="flex items-start gap-4 p-5 md:p-6">
                <span className="bg-peach text-primary flex size-9 shrink-0 items-center justify-center rounded-full">
                  <Icon aria-hidden="true" className="size-4" />
                </span>
                <div className="flex flex-col gap-0.5">
                  <h3 className="font-semibold">
                    {t(`limits.guard.${guard}.title`)}
                  </h3>
                  <p className="text-muted-foreground">
                    {t(`limits.guard.${guard}.body`)}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </Section>
  );
};
