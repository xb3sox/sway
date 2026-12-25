import { cn } from "@workspace/ui";
import { Icons } from "@workspace/ui-web/icons";

import { appConfig } from "~/config/app";
import { getTranslation } from "~/lib/i18n";
import { HomeAction } from "~/modules/marketing/home/action";
import { HomeSection, HomeTitle } from "~/modules/marketing/home/layout";
import { StateLabel } from "~/modules/marketing/home/panel";

/** The last word: a waitlist message still to be sent, or the store buttons. */
export const Banner = async () => {
  const { t } = await getTranslation({ ns: ["marketing", "extension"] });

  if (appConfig.stores.length > 0)
    return (
      <HomeSection id="banner" className="grid justify-items-start gap-6">
        <HomeTitle>{t("marketing:cta.question")}</HomeTitle>
        <p className="text-lg text-pretty">{t("marketing:cta.description")}</p>
        <HomeAction />
      </HomeSection>
    );

  const bubble =
    "rounded-[28px] px-[26px] py-5 text-balance rtl:tracking-normal rtl:leading-[1.6]";
  return (
    <HomeSection id="banner" className="grid gap-7">
      <HomeTitle>{t("marketing:cta.waitlist")}</HomeTitle>
      <div className="grid gap-3">
        <p
          className={cn(
            bubble,
            "bg-theirs text-theirs-foreground w-fit max-w-[26em] rounded-es-lg text-[clamp(19px,1.9vw,26px)] leading-[1.4] font-medium tracking-[-0.015em]",
          )}
        >
          {t("marketing:waitlist.subtitle")}
        </p>
        <div className="ms-auto grid w-full max-w-[680px] gap-3.5">
          <StateLabel icon={Icons.Pencil} className="justify-end">
            {t("extension:chat.draftUnsent")}
          </StateLabel>
          <p
            className={cn(
              bubble,
              "bg-draft text-draft-foreground ms-auto w-fit rounded-ee-lg text-[clamp(24px,2.6vw,36px)] leading-[1.3] font-semibold tracking-[-0.025em]",
            )}
          >
            {t("marketing:cta.draft")}
          </p>
          <div className="sm:justify-self-end">
            <HomeAction />
          </div>
        </div>
      </div>
    </HomeSection>
  );
};
