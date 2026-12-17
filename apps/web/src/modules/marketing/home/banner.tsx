import { appConfig } from "~/config/app";
import { getSession } from "~/lib/auth/server";
import { getTranslation } from "~/lib/i18n";
import { StoreButtons } from "~/modules/marketing/install/store-buttons";
import { CtaButton } from "~/modules/marketing/layout/cta-button";
import { Section } from "~/modules/marketing/layout/section";

export const Banner = async () => {
  const { t } = await getTranslation({ ns: "marketing" });
  const session = await getSession();

  return (
    <Section id="banner">
      <div className="bg-card relative isolate flex w-full max-w-5xl flex-col items-center gap-6 overflow-hidden rounded-2xl border px-6 py-14 text-center md:py-20">
        <div
          aria-hidden="true"
          className="bg-primary/20 absolute inset-x-1/4 -bottom-24 -z-10 h-48 rounded-full blur-3xl"
        />
        <h2 className="text-3xl leading-none font-semibold tracking-tighter text-balance md:text-5xl">
          {t("cta.question")}
        </h2>
        <p className="text-muted-foreground text-pretty lg:text-lg">
          {t("cta.description")}
        </p>
        {appConfig.stores.length > 0 ? (
          <StoreButtons links={appConfig.stores} />
        ) : (
          <CtaButton initialSession={session} guest="waitlist" />
        )}
      </div>
    </Section>
  );
};
