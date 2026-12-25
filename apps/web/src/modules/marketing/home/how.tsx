import { cn } from "@workspace/ui";
import { Icons } from "@workspace/ui-web/icons";

import { getTranslation } from "~/lib/i18n";
import { sampleDate } from "~/modules/marketing/home/content";
import { HomeSection, HomeTitle, rail } from "~/modules/marketing/home/layout";
import { StateLabel } from "~/modules/marketing/home/panel";

import type { ReactNode } from "react";

const bubble =
  "w-fit max-w-[92%] rounded-[26px] px-5 pt-4 pb-[18px] text-[clamp(23px,2.5vw,34px)] leading-[1.3] font-semibold tracking-[-0.022em] text-balance md:max-w-none md:rounded-[36px] md:px-8 md:pt-6 md:pb-[26px] rtl:leading-[1.45] rtl:tracking-normal";

/** One reply, from their message to a date: each state in its own look. */
export const How = async () => {
  const { t, i18n } = await getTranslation({ ns: ["marketing", "extension"] });
  const when = sampleDate(i18n.language, {
    weekday: "long",
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <HomeSection id="how">
      <HomeTitle>{t("marketing:steps.title")}</HomeTitle>
      <ol className="mt-11 grid gap-y-[52px] md:mt-20 md:gap-y-16">
        <Step
          title={t("marketing:steps.step.write.title")}
          body={t("marketing:steps.step.write.body")}
        >
          <p
            className={cn(
              bubble,
              "bg-theirs text-theirs-foreground rounded-es-lg md:rounded-es-lg",
            )}
          >
            {t("marketing:sample.last")}
          </p>
        </Step>
        <Step
          title={t("marketing:steps.step.draft.title")}
          body={t("marketing:steps.step.draft.body")}
        >
          <p
            className={cn(
              bubble,
              "bg-draft text-draft-foreground ms-auto rounded-ee-lg md:rounded-ee-lg",
            )}
          >
            {t("marketing:sample.draft")}
          </p>
          <StateLabel icon={Icons.Pencil} className="mt-2.5 justify-end">
            {t("extension:chat.draftUnsent")}
          </StateLabel>
        </Step>
        <Step
          title={t("marketing:steps.step.send.title")}
          body={t("marketing:steps.step.send.body")}
        >
          <p
            className={cn(
              bubble,
              "bg-sent text-sent-foreground ms-auto rounded-ee-lg md:rounded-ee-lg",
            )}
          >
            {t("marketing:sample.draft")}
          </p>
          <StateLabel icon={Icons.Check} className="mt-2.5 justify-end">
            {t("marketing:sample.sent")}
          </StateLabel>
        </Step>
        <Step
          title={t("marketing:steps.step.agree.title")}
          body={t("marketing:steps.step.agree.body")}
        >
          <p
            className={cn(
              bubble,
              "bg-success text-success-foreground flex w-full max-w-none flex-wrap justify-between gap-x-6 rounded-2xl md:rounded-[20px]",
            )}
          >
            <span className="inline-block first-letter:uppercase">{when}</span>
            <span>{t("marketing:sample.place")}</span>
          </p>
          <StateLabel icon={Icons.Check} className="mt-2.5">
            {t("marketing:sample.confirmed")}
          </StateLabel>
        </Step>
      </ol>
    </HomeSection>
  );
};

const Step = ({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children: ReactNode;
}) => (
  <li className={cn(rail, "gap-y-4")}>
    <div>
      <h3 className="text-xl leading-7 font-bold tracking-[-0.01em] rtl:tracking-normal">
        {title}
      </h3>
      <p className="text-muted-foreground mt-1.5 text-[17px] leading-[1.55] text-pretty md:max-w-[19em] md:text-lg">
        {body}
      </p>
    </div>
    <div className="min-w-0">{children}</div>
  </li>
);
