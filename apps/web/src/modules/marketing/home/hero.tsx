import Image from "next/image";

import { buttonVariants } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { appConfig } from "~/config/app";
import { pathsConfig } from "~/config/paths";
import { getSession } from "~/lib/auth/server";
import { getTranslation } from "~/lib/i18n";
import { TurboLink } from "~/modules/common/turbo-link";
import { heroFacts, heroPhoto } from "~/modules/marketing/home/content";
import { StoreButtons } from "~/modules/marketing/install/store-buttons";
import { CtaButton } from "~/modules/marketing/layout/cta-button";
import { Section, SectionBadge } from "~/modules/marketing/layout/section";

export const Hero = async () => {
  const { t } = await getTranslation();
  const session = await getSession();

  return (
    <Section
      id="hero"
      className="gap-5 px-3 py-4 sm:gap-6 sm:py-6 md:gap-6 md:py-8 lg:gap-6 lg:py-8"
    >
      <div className="yovlo-hero">
        <div className="relative z-10 flex min-w-0 flex-col items-start gap-5 px-6 pb-8 sm:px-10 lg:justify-center lg:py-14 lg:ps-14 lg:pe-0">
          <TurboLink href="/pricing">
            <SectionBadge>
              {t("announcement")}

              <Icons.ChevronRight className="text-foreground ms-1.5 size-3 shrink-0 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
            </SectionBadge>
          </TurboLink>
          <h1 className="text-[clamp(2.15rem,6vw,4.5rem)] leading-[1.02] font-extrabold tracking-[-0.03em] text-balance rtl:leading-tight rtl:tracking-normal">
            {t("hero.headline.lead")}{" "}
            <span className="block">{t("hero.headline.accent")}</span>
          </h1>
          <p className="text-muted-foreground max-w-[560px] text-base leading-relaxed text-pretty sm:text-lg">
            {t("hero.lede")}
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
          <ul className="text-muted-foreground flex flex-col gap-x-6 gap-y-2 text-sm sm:flex-row sm:flex-wrap ">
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

        <div className="yovlo-scene">
          <Image
            src={heroPhoto.src}
            alt={t("hero.photo")}
            width={heroPhoto.width}
            height={heroPhoto.height}
            sizes="(max-width: 1024px) 100vw, 65vw"
            className="yovlo-photo rtl:-scale-x-100"
            loading="eager"
            fetchPriority="high"
          />
          <div
            aria-hidden="true"
            className="bg-card/95 absolute end-5 bottom-5 hidden w-60 flex-col gap-2 rounded-3xl p-4 shadow-lg backdrop-blur lg:flex"
          >
            <span className="text-primary flex items-center gap-1.5 text-xs font-semibold">
              <Icons.Sparkles className="size-3.5" />
              {t("inside.demo.suggested")}
            </span>
            <p className="text-sm leading-snug">{t("inside.demo.draft1")}</p>
            <span className="bg-primary text-primary-foreground flex items-center justify-center gap-1.5 self-end rounded-full px-3 py-1.5 text-xs font-semibold">
              <Icons.Send className="size-3.5 rtl:-scale-x-100" />
              {t("inside.demo.send")}
            </span>
          </div>
        </div>
      </div>
      <p className="text-muted-foreground max-w-2xl text-center text-sm text-balance lg:col-span-2 lg:mx-auto">
        {t("disclaimer")}
      </p>
    </Section>
  );
};
