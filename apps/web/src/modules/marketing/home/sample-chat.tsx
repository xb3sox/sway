import { cn } from "@workspace/ui";
import { Icons } from "@workspace/ui-web/icons";

import { appConfig } from "~/config/app";
import { getTranslation } from "~/lib/i18n";
import { PanelAvatar, PanelTabs } from "~/modules/marketing/home/panel";
import { SampleReply } from "~/modules/marketing/home/sample-reply";

const bubble = "w-fit max-w-[300px] rounded-[20px] px-3.5 py-2.5";
const theirs = "bg-theirs text-theirs-foreground rounded-es-md";

/**
 * The panel, docked where the browser docks it. Its words are the extension's
 * own, read on the server, so the two cannot drift apart. Below `lg` only the
 * chat and the reply are left.
 */
export const SampleChat = async () => {
  const { t } = await getTranslation({ ns: ["marketing", "extension"] });
  const label = t("marketing:sample.label");

  return (
    <aside
      id="sample"
      aria-label={t("marketing:sample.region")}
      className="relative flex flex-col px-6 pt-7 pb-16 text-sm [--sample-out:calc(-15px-clamp(36px,(100vw-1024px)*.356,148px))] sm:container md:pt-11 md:pb-[104px] lg:max-w-none lg:border-s lg:p-0"
    >
      <div className="text-muted-foreground hidden h-11 items-center gap-2 border-b ps-4 pe-3 text-[13px] font-semibold lg:flex">
        <Icons.Logo aria-hidden="true" className="text-foreground size-5" />
        <span className="flex-1">
          {appConfig.name} · {label}
        </span>
        <Icons.X aria-hidden="true" className="size-5" />
      </div>
      <div
        aria-hidden="true"
        className="hidden min-h-14 items-center gap-2.5 px-4 pt-2 pb-1 lg:flex"
      >
        <Icons.ArrowLeft className="size-5 rtl:rotate-180" />
        <PanelAvatar>{t("marketing:sample.name").slice(0, 1)}</PanelAvatar>
        <span className="flex-1 text-lg font-bold">
          {t("marketing:sample.name")}
        </span>
        <Icons.ExternalLink className="size-5 rtl:-scale-x-100" />
      </div>
      <div
        aria-hidden="true"
        className="bg-muted text-muted-foreground mx-4 hidden grid-cols-2 rounded-xl p-1 text-center text-[13px] leading-9 font-semibold lg:grid"
      >
        <span className="bg-background text-foreground rounded-[9px]">
          {t("extension:chat.chat")}
        </span>
        <span>{t("extension:chat.memory")}</span>
      </div>

      <div className="grid gap-2 rounded-[20px] border p-4 text-[15px] leading-[22px] md:gap-3 md:rounded-none md:border-0 md:p-0 lg:gap-2 lg:px-4 lg:pt-2.5 lg:pb-4">
        <p className="text-muted-foreground text-[13px] leading-[18px] lg:hidden">
          {label}
        </p>
        <p
          className={cn(
            bubble,
            theirs,
            "hidden lg:[@media(min-height:780px)]:block",
          )}
        >
          {t("marketing:sample.first")}
        </p>
        <p
          className={cn(
            bubble,
            "bg-sent text-sent-foreground ms-auto hidden rounded-ee-md lg:block",
          )}
        >
          {t("marketing:sample.mine")}
        </p>
        <p
          className={cn(
            bubble,
            theirs,
            "text-base md:max-w-none md:rounded-[26px] md:rounded-es-lg md:px-5 md:py-3.5 md:text-xl md:font-medium lg:rounded-[20px] lg:rounded-es-md lg:px-3.5 lg:py-2.5 lg:text-[15px] lg:leading-[22px] lg:font-normal",
          )}
        >
          {t("marketing:sample.last")}
        </p>

        <SampleReply
          text={t("marketing:sample.draft")}
          words={{
            draft: t("extension:chat.draftUnsent"),
            sent: t("marketing:sample.sent"),
            send: t("extension:chat.send"),
            note: t("marketing:sample.note"),
            again: t("marketing:sample.again"),
          }}
          tone={
            <span
              aria-hidden="true"
              className="text-muted-foreground hidden items-center gap-1 font-semibold lg:flex"
            >
              {t("extension:style.mine")}
              <Icons.ChevronDown className="size-4" />
            </span>
          }
          extras={
            <div aria-hidden="true" className="hidden lg:block">
              <div className="text-muted-foreground flex min-h-11 items-center justify-between text-[13px] font-semibold">
                <span className="flex items-center gap-1.5">
                  <Icons.RefreshCw className="size-4" />
                  {t("extension:chat.redo")}
                </span>
                <span className="flex items-center gap-1.5">
                  <Icons.ThumbsDown className="size-4" />
                  {t("extension:chat.dislike")}
                </span>
              </div>
              <div className="mt-2 hidden border-t pt-3 pb-0.5 [@media(min-height:880px)]:block">
                <p className="text-muted-foreground mb-2 text-[13px]">
                  {t("extension:chat.options")}
                </p>
                <p className="text-muted-foreground">
                  {t("marketing:sample.option")}
                </p>
              </div>
            </div>
          }
        />
      </div>
      <div aria-hidden="true" className="mt-auto hidden lg:block">
        <PanelTabs />
      </div>
    </aside>
  );
};
