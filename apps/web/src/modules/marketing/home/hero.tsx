import { buttonVariants } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { appConfig } from "~/config/app";
import { pathsConfig } from "~/config/paths";
import { getSession } from "~/lib/auth/server";
import { getLocale, getTranslation } from "~/lib/i18n";
import { TurboLink } from "~/modules/common/turbo-link";
import { heroFacts, heroScenes } from "~/modules/marketing/home/content";
import { HeroFrame } from "~/modules/marketing/home/hero-frame";
import { StoreButtons } from "~/modules/marketing/install/store-buttons";
import { CtaButton } from "~/modules/marketing/layout/cta-button";
import { Section, SectionBadge } from "~/modules/marketing/layout/section";

export const Hero = async () => {
  const { t } = await getTranslation();
  const session = await getSession();
  const locale = await getLocale();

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
        <HeroFrame scenes={heroScenes(locale)} />
      </div>

      <p className="text-muted-foreground max-w-2xl text-center text-sm text-balance lg:col-span-2 lg:mx-auto">
        {t("disclaimer")}
      </p>
    </Section>
  );
};
