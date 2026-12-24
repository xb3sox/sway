import { getTranslation } from "~/lib/i18n";
import { HomeAction } from "~/modules/marketing/home/action";
import { textLink } from "~/modules/marketing/home/layout";
import { SampleChat } from "~/modules/marketing/home/sample-chat";

export const Hero = async () => {
  const { t } = await getTranslation({ ns: "marketing" });

  return (
    <section
      id="hero"
      className="lg:grid lg:min-h-[min(calc(100svh-4rem),900px)] lg:grid-cols-[minmax(0,1fr)_380px] lg:border-b lg:ps-[max(2rem,calc((100%-80rem)/2+2rem))]"
    >
      <div className="mx-auto flex w-full flex-col px-6 sm:container lg:max-w-none lg:ps-0 lg:pe-12">
        <div className="pt-7 md:pt-12 lg:my-auto lg:pt-6 lg:pb-10">
          <h1 className="text-[min(13vw,60px)] leading-[0.98] font-extrabold tracking-[-0.05em] text-balance md:text-[12.7vw] lg:text-[clamp(46px,7.75vw,124px)] lg:leading-[0.94] rtl:leading-[1.22] rtl:tracking-normal lg:rtl:text-[clamp(44px,6.6vw,104px)] [&:lang(es)]:text-[11.6vw] lg:[&:lang(es)]:text-[clamp(46px,6.4vw,104px)]">
            {t("hero.headline.lead")}{" "}
            <span className="block">{t("hero.headline.accent")}</span>
          </h1>
          <p className="mt-[18px] mb-[22px] max-w-[26em] text-lg leading-[1.5] text-pretty md:mt-8 md:mb-9 md:text-[22px] rtl:leading-[1.7] max-md:rtl:text-xl">
            {t("hero.lede")}
          </p>
          <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
            <HomeAction />
            <a href="#how" className={`${textLink} max-md:hidden`}>
              {t("hero.how")}
            </a>
          </div>
          <p className="text-muted-foreground mt-3 text-sm leading-[22px] text-pretty md:mt-5 md:text-[15px]">
            {t("hero.under")}
          </p>
        </div>
        <p className="text-muted-foreground pt-2 text-sm text-pretty lg:pb-7">
          {t("disclaimer")}
        </p>
      </div>
      <SampleChat />
    </section>
  );
};
