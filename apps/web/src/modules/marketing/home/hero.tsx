import Image from "next/image";

import { buttonVariants } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { appConfig } from "~/config/app";
import { pathsConfig } from "~/config/paths";
import { getSession } from "~/lib/auth/server";
import { getLocale, getTranslation } from "~/lib/i18n";
import { TurboLink } from "~/modules/common/turbo-link";
import {
  heroFacts,
  heroPanel,
  tinderHost,
} from "~/modules/marketing/home/content";
import { StoreButtons } from "~/modules/marketing/install/store-buttons";
import { CtaButton } from "~/modules/marketing/layout/cta-button";
import { Section, SectionBadge } from "~/modules/marketing/layout/section";

export const Hero = async () => {
  const { t } = await getTranslation();
  const session = await getSession();
  const panel = heroPanel(await getLocale());

  return (
    <Section
      id="hero"
      className="gap-10 sm:gap-10 md:gap-12 lg:grid lg:grid-cols-2 lg:items-center lg:gap-16"
    >
      <div className="flex flex-col items-center gap-6 text-center lg:items-start lg:text-start">
        <TurboLink href="/pricing">
          <SectionBadge>
            {t("announcement")}

            <Icons.ChevronRight className="text-foreground ms-1.5 size-3 shrink-0 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
          </SectionBadge>
        </TurboLink>
        <h1 className="text-[2.5rem] leading-none font-bold tracking-[-0.03em] text-balance sm:text-6xl lg:text-[4rem]">
          {t("product.title")}
        </h1>
        <p className="text-muted-foreground max-w-[560px] text-base leading-relaxed text-pretty sm:text-lg">
          {t("product.description")}
        </p>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:gap-3">
          {appConfig.stores.length > 0 ? (
            <StoreButtons links={appConfig.stores} />
          ) : (
            <CtaButton initialSession={session} guest="waitlist" />
          )}

          <TurboLink
            href={pathsConfig.marketing.contact}
            className={buttonVariants({ variant: "outline" })}
          >
            {t("contact.cta")}
          </TurboLink>
        </div>
        <ul className="text-muted-foreground flex flex-col gap-x-6 gap-y-2 text-sm sm:flex-row sm:flex-wrap sm:justify-center lg:justify-start">
          {heroFacts.map((fact) => (
            <li key={fact} className="flex items-center gap-2">
              <Icons.Check
                aria-hidden="true"
                className="text-primary size-4 shrink-0"
              />
              {t(`hero.facts.${fact}`)}
            </li>
          ))}
        </ul>
      </div>

      <div className="relative mx-auto w-full max-w-[420px] sm:max-w-xl lg:max-w-none">
        <div
          aria-hidden="true"
          className="bg-primary/25 absolute inset-x-10 inset-y-16 -z-10 rounded-full blur-3xl"
        />
        <div className="bg-card overflow-hidden rounded-2xl border">
          <div
            aria-hidden="true"
            className="hidden items-center gap-3 border-b px-4 py-2.5 sm:flex"
          >
            <span className="flex gap-1.5">
              <span className="bg-muted size-2.5 rounded-full" />
              <span className="bg-muted size-2.5 rounded-full" />
              <span className="bg-muted size-2.5 rounded-full" />
            </span>
            <span
              dir="ltr"
              className="bg-muted text-muted-foreground mx-auto flex h-6 w-1/2 items-center justify-center rounded-md text-xs"
            >
              {tinderHost}
            </span>
            <span className="w-10" />
          </div>
          <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <div
              aria-hidden="true"
              className="hidden flex-col gap-3 p-4 sm:flex"
            >
              <span className="bg-muted aspect-[3/4] w-full rounded-xl" />
              <span className="bg-muted h-3 w-2/3 rounded-full" />
              <span className="bg-muted h-3 w-1/2 rounded-full" />
              <span className="mt-auto flex justify-center gap-3">
                <span className="bg-muted size-9 rounded-full" />
                <span className="bg-muted size-9 rounded-full" />
                <span className="bg-muted size-9 rounded-full" />
              </span>
            </div>
            <div className="relative col-span-2 aspect-[4/5] overflow-hidden sm:col-span-1 sm:border-s">
              <Image
                src={panel.src}
                alt={t("hero.panel")}
                width={panel.width}
                height={panel.height}
                sizes="(max-width: 640px) 420px, 360px"
                className="absolute inset-x-0 top-0 h-auto w-full"
                loading="eager"
                fetchPriority="high"
              />
            </div>
          </div>
        </div>
      </div>

      <p className="text-muted-foreground max-w-2xl text-center text-sm text-balance lg:col-span-2 lg:mx-auto">
        {t("disclaimer")}
      </p>
    </Section>
  );
};
