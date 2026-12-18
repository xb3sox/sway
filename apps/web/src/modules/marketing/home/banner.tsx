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
      <div className="bg-peach text-on-tint flex w-full max-w-5xl flex-col items-center gap-6 rounded-[2rem] rounded-ss-[5rem] rounded-ee-[5rem] px-6 py-16 text-center md:py-24">
        <h2 className="text-4xl leading-[1.05] font-bold tracking-[-0.03em] text-balance md:text-5xl lg:text-6xl rtl:leading-tight rtl:tracking-normal">
          {t("cta.question")}
        </h2>
        <p className="max-w-xl text-pretty lg:text-lg">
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
