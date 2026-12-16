import Image from "next/image";

import { buttonVariants } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { appConfig } from "~/config/app";
import { pathsConfig } from "~/config/paths";
import { getSession } from "~/lib/auth/server";
import { getLocale, getTranslation } from "~/lib/i18n";
import { TurboLink } from "~/modules/common/turbo-link";
import { heroFacts, heroPanel } from "~/modules/marketing/home/content";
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
      className="gap-10 sm:gap-10 md:gap-12 lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-center lg:gap-16"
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

      <div className="relative mx-auto w-full max-w-[340px] lg:max-w-[380px]">
        <div
          aria-hidden="true"
          className="bg-primary/25 absolute inset-x-6 inset-y-16 -z-10 rounded-full blur-3xl"
        />
        <div className="bg-card relative aspect-[4/5] overflow-hidden rounded-2xl border">
          <Image
            src={panel.src}
            alt={t("hero.panel")}
            width={panel.width}
            height={panel.height}
            sizes="(max-width: 1024px) 340px, 380px"
            className="absolute inset-x-0 top-0 h-auto w-full"
            loading="eager"
            fetchPriority="high"
          />
        </div>
      </div>

      <p className="text-muted-foreground max-w-2xl text-center text-sm text-balance lg:col-span-2 lg:mx-auto">
        {t("disclaimer")}
      </p>
    </Section>
  );
};
