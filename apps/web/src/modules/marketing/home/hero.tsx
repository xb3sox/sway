import Image from "next/image";

import { buttonVariants } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { appConfig } from "~/config/app";
import { pathsConfig } from "~/config/paths";
import { getSession } from "~/lib/auth/server";
import { getTranslation } from "~/lib/i18n";
import { TurboLink } from "~/modules/common/turbo-link";
import { ConnectingLine } from "~/modules/marketing/home/connecting-line";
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
      className="gap-14 sm:gap-14 md:gap-16 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-center lg:gap-16"
    >
      <div className="flex flex-col items-center gap-6 text-center lg:items-start lg:text-start">
        <TurboLink href="/pricing">
          <SectionBadge>
            {t("announcement")}

            <Icons.ChevronRight className="text-foreground ms-1.5 size-3 shrink-0 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
          </SectionBadge>
        </TurboLink>
        <h1 className="text-[2.75rem] leading-[1.02] font-extrabold tracking-[-0.03em] text-balance sm:text-6xl lg:text-[4.5rem] rtl:leading-tight rtl:tracking-normal">
          {t("hero.headline.lead")}{" "}
          <span className="font-accent text-primary font-normal tracking-normal italic rtl:[font-family:inherit] rtl:font-extrabold rtl:not-italic">
            {t("hero.headline.accent")}
          </span>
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

      <div className="relative mx-auto mb-12 w-full max-w-[460px] sm:mb-0 sm:max-w-xl lg:max-w-none">
        <div className="relative aspect-[3/2] overflow-hidden rounded-[2rem] rounded-ss-[5rem] rounded-ee-[5rem]">
          <Image
            src={heroPhoto.src}
            alt={t("hero.photo")}
            width={heroPhoto.width}
            height={heroPhoto.height}
            sizes="(max-width: 1024px) 92vw, 640px"
            className="size-full object-cover object-[72%_40%] rtl:-scale-x-100"
            loading="eager"
            fetchPriority="high"
          />
        </div>
        <ConnectingLine className="absolute inset-0 size-full rtl:-scale-x-100" />
        <div
          aria-hidden="true"
          className="bg-card absolute -bottom-16 flex w-56 flex-col gap-2 rounded-2xl border p-3 shadow-[0_12px_40px_-16px_rgb(37_27_25/0.35)] sm:-bottom-6 sm:w-64 ltr:-left-3 lg:ltr:-left-10 rtl:-right-3 lg:rtl:-right-10"
        >
          <span className="text-primary flex items-center gap-1.5 text-xs font-semibold">
            <Icons.Sparkles className="size-3.5" />
            {t("inside.demo.suggested")}
          </span>
          <p className="text-sm leading-snug">{t("inside.demo.draft1")}</p>
          <span className="bg-primary text-primary-foreground flex items-center justify-center gap-1.5 self-end rounded-lg px-3 py-1.5 text-xs font-semibold">
            <Icons.Send className="size-3.5 rtl:-scale-x-100" />
            {t("inside.demo.send")}
          </span>
        </div>
      </div>

      <p className="text-muted-foreground max-w-2xl text-center text-sm text-balance lg:col-span-2 lg:mx-auto">
        {t("disclaimer")}
      </p>
    </Section>
  );
};
