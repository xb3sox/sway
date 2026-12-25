import { cn } from "@workspace/ui";
import { Icons } from "@workspace/ui-web/icons";

import { getTranslation } from "~/lib/i18n";
import { HomeSection, HomeTitle } from "~/modules/marketing/home/layout";
import { PanelAvatar, PanelTabs } from "~/modules/marketing/home/panel";

const matches = ["w-[82%]", "w-[58%]", "w-[74%]", "w-[66%]", "w-[80%]"];
const messages = [
  "ms-auto w-[56%] bg-border",
  "w-[38%] bg-theirs",
  "w-[47%] bg-theirs",
  "ms-auto w-[42%] bg-border",
  "w-[52%] bg-theirs",
];

/** Where YOVLO sits: a grey browser tab, and the panel's chat list beside it. */
export const Beside = async () => {
  const { t } = await getTranslation({ ns: "marketing" });

  return (
    <HomeSection className="pt-16 md:pt-20 lg:pt-32">
      <div className="grid items-end gap-x-[72px] gap-y-5 lg:grid-cols-2">
        <HomeTitle>{t("band.title")}</HomeTitle>
        <p className="text-muted-foreground max-w-[32em] text-[17px] leading-[1.55] text-pretty md:text-lg">
          {t("band.description")}
        </p>
      </div>

      <div
        role="img"
        aria-label={t("band.picture")}
        className="mt-10 grid overflow-hidden rounded-[20px] border md:mt-12 md:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[232px_minmax(0,1fr)_380px]"
      >
        <div className="bg-theirs col-span-full h-12 px-4 pt-2.5">
          <div className="bg-background flex h-full w-[216px] items-center gap-2.5 rounded-t-xl px-3.5">
            <span className="bg-border size-3.5 rounded-full" />
            <span className="bg-border h-2 w-24 rounded" />
          </div>
        </div>
        <div className="hidden content-start gap-5 border-e p-4 xl:grid">
          {matches.map((width) => (
            <div key={width} className="flex items-center gap-3">
              <span className="bg-theirs size-10 shrink-0 rounded-full" />
              <span className="flex-1">
                <span className={cn("bg-theirs block h-2.5 rounded", width)} />
              </span>
            </div>
          ))}
        </div>
        <div className="hidden content-end gap-3 p-7 md:grid">
          {messages.map((look) => (
            <span key={look} className={cn("h-11 rounded-[20px]", look)} />
          ))}
          <span className="mt-3 h-11 rounded-full border" />
        </div>
        <ChatList />
      </div>
      <p className="text-muted-foreground mt-3.5 text-[15px] leading-[1.5] text-pretty">
        {t("band.caption")}
      </p>
    </HomeSection>
  );
};

const ChatList = async () => {
  const { t } = await getTranslation({ ns: ["marketing", "extension"] });
  const row = "flex min-h-16 items-center gap-2.5 px-2.5 py-2.5";
  const more = (
    <Icons.ChevronRight className="text-muted-foreground size-5 shrink-0 rtl:rotate-180" />
  );
  const waiting =
    "bg-draft text-draft-foreground inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[13px] leading-5 font-semibold [&>svg]:size-3.5";

  return (
    <div className="flex min-w-0 flex-col text-sm md:h-[560px] md:border-s">
      <div className="flex min-h-[60px] items-center gap-3 ps-4 pe-4 pt-2.5">
        <Icons.LogoText className="h-9 w-[76px]" />
        <span className="border-input ms-auto flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 font-semibold">
          <Icons.Pause className="size-4" />
          {t("extension:status.pause")}
        </span>
        <Icons.Settings className="size-5" />
      </div>
      <p className="px-4 pt-0.5 text-[28px] leading-[34px] font-extrabold tracking-[-0.03em] rtl:leading-[42px] rtl:tracking-normal">
        {t("extension:tab.chats")}
      </p>
      <span className="border-input bg-muted text-muted-foreground mx-4 mt-2 flex min-h-[46px] items-center gap-2.5 rounded-full border px-3.5 text-[15px]">
        <Icons.Search className="size-5" />
        {t("extension:chats.search")}
      </span>
      <div className="flex flex-wrap gap-2 px-4 pt-3 pb-1 text-[13px] [&>span]:flex [&>span]:min-h-9 [&>span]:items-center [&>span]:gap-1.5 [&>span]:rounded-full [&>span]:border [&>span]:px-3">
        <span className="bg-primary text-primary-foreground border-primary font-semibold">
          {t("extension:chats.all")}
        </span>
        <span>{t("extension:chats.yourTurn")} 2</span>
        <span className="border-destructive text-destructive">
          <Icons.ShieldAlert className="size-4" />
          {t("extension:chats.scam")} 1
        </span>
      </div>

      <div className="px-4 pt-2 pb-6">
        <div className={cn(row, "border-destructive rounded-[18px] border")}>
          <span className="border-destructive text-destructive grid size-10 shrink-0 place-items-center rounded-full border">
            <Icons.ShieldAlert className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-bold">{t("marketing:sample.others.scam")}</p>
            <p className="text-destructive text-[13px] leading-[18px]">
              {t("extension:flag.phone")} · {t("extension:flag.whatsapp")}
            </p>
          </div>
          {more}
        </div>
        <div className={row}>
          <PanelAvatar>{t("marketing:sample.name").slice(0, 1)}</PanelAvatar>
          <div className="min-w-0 flex-1">
            <p className="font-bold">{t("marketing:sample.name")}</p>
            <p className="text-muted-foreground truncate text-[13px] leading-[18px]">
              {t("marketing:sample.last")}
            </p>
          </div>
          <span className={waiting}>
            <Icons.Pencil />
            {t("extension:chat.ready")}
          </span>
          {more}
        </div>
        <div className={cn(row, "border-t")}>
          <PanelAvatar>
            {t("marketing:sample.others.pending").slice(0, 1)}
          </PanelAvatar>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2.5 font-bold">
              {t("marketing:sample.others.pending")}
              <span className={waiting}>
                <Icons.Clock />
                {t("extension:date.proposed")}
              </span>
            </p>
            <p className="text-muted-foreground truncate text-[13px] leading-[18px]">
              {t("marketing:sample.others.reply")}
            </p>
          </div>
          {more}
        </div>
      </div>
      <PanelTabs on="chats" />
    </div>
  );
};
