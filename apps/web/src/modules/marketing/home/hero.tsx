import Image from "next/image";

import { buttonVariants } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { appConfig } from "~/config/app";
import { pathsConfig } from "~/config/paths";
import { getSession } from "~/lib/auth/server";
import { getLocale, getTranslation } from "~/lib/i18n";
import { TurboLink } from "~/modules/common/turbo-link";
import { heroImage } from "~/modules/marketing/home/content";
import { StoreButtons } from "~/modules/marketing/install/store-buttons";
import { CtaButton } from "~/modules/marketing/layout/cta-button";
import { Section, SectionBadge } from "~/modules/marketing/layout/section";

export const Hero = async () => {
  const { t } = await getTranslation();
  const session = await getSession();
  const image = heroImage(await getLocale());

  return (
    <Section id="hero" className="gap-6 sm:gap-6 md:gap-6 lg:gap-6">
      <TurboLink
        href="/pricing"
        className="animate-fade-in -translate-y-4 opacity-[0.001]"
      >
        <SectionBadge>
          {t("announcement")}

          <Icons.ChevronRight className="text-foreground ml-1.5 size-3 shrink-0 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
        </SectionBadge>
      </TurboLink>
      <h1 className="animate-fade-in mt-4 -translate-y-4 text-center text-5xl leading-[0.95] font-semibold tracking-tighter text-balance opacity-[0.001] [--animation-delay:200ms] sm:text-6xl md:text-7xl lg:text-[5.5rem]">
        {t("product.title")}
      </h1>
      <p className="animate-fade-in text-muted-foreground mx-auto mb-3 max-w-[560px] -translate-y-4 text-center text-lg leading-[26px] text-balance opacity-[0.001] [--animation-delay:400ms] sm:text-xl">
        {t("product.description")}
      </p>
      <div className="animate-fade-in mx-auto flex w-full -translate-y-4 flex-col gap-2 opacity-[0.001] ease-in-out [--animation-delay:600ms] sm:w-auto sm:flex-row sm:gap-3">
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
      <Image
        src={image.src}
        alt={t("product.screenshot")}
        width={image.width}
        height={image.height}
        sizes="(max-width: 1024px) 100vw, 1024px"
        className="mt-4 h-auto w-full max-w-5xl rounded-md border sm:mt-8 md:mt-12 md:rounded-lg lg:rounded-xl"
        loading="eager"
        fetchPriority="high"
      />
      <p className="text-muted-foreground max-w-2xl text-center text-sm text-balance">
        {t("disclaimer")}
      </p>
    </Section>
  );
};
