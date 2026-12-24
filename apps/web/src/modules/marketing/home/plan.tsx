import { cn } from "@workspace/ui";
import { Icons } from "@workspace/ui-web/icons";

import { getTranslation } from "~/lib/i18n";
import {
  datePlanPoints,
  sampleDate,
  sampleDays,
  sampleTimes,
} from "~/modules/marketing/home/content";
import { HomeSection, HomeTitle } from "~/modules/marketing/home/layout";
import { PanelTabs } from "~/modules/marketing/home/panel";

export const Plan = async () => {
  const { t } = await getTranslation({ ns: "marketing" });

  return (
    <HomeSection className="grid items-center gap-x-14 gap-y-10 lg:grid-cols-[380px_minmax(0,1fr)] xl:gap-x-24">
      <Planner />
      <div className="max-lg:order-first">
        <HomeTitle>{t("datePlan.title")}</HomeTitle>
        <p className="text-muted-foreground mt-4 max-w-[27em] text-[17px] leading-[1.55] text-pretty md:text-lg">
          {t("datePlan.description")}
        </p>
        <ul className="mt-7 divide-y border-y">
          {datePlanPoints.map((point) => (
            <li
              key={point}
              className="grid gap-x-6 gap-y-1 py-4 text-[17px] leading-[1.55] md:grid-cols-[200px_minmax(0,1fr)]"
            >
              <h3 className="font-bold">
                {t(`datePlan.points.${point}.title`)}
              </h3>
              <p className="text-muted-foreground text-pretty">
                {t(`datePlan.points.${point}.body`)}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </HomeSection>
  );
};

const chip = (isOn: boolean) =>
  cn(
    "flex min-h-9 items-center rounded-full border px-3 text-[13px] whitespace-nowrap",
    isOn && "bg-primary text-primary-foreground border-primary font-semibold",
  );

/** The panel's date planner, with a plan nobody has agreed to yet. */
const Planner = async () => {
  const { t, i18n } = await getTranslation({ ns: ["marketing", "extension"] });
  const locale = i18n.language;
  const label = "text-muted-foreground text-[13px] leading-[18px]";

  return (
    <div
      role="img"
      aria-label={t("marketing:datePlan.picture")}
      className="mx-auto w-full max-w-[380px] overflow-hidden rounded-[20px] border text-sm"
    >
      <div className="grid gap-2 px-4 pt-4 pb-[18px]">
        <p className="text-base font-semibold">{t("extension:plan.when")}</p>
        <p className={label}>{t("extension:plan.day")}</p>
        <div className="flex flex-wrap gap-2">
          {sampleDays.map((day) => (
            <span key={day} className={chip(day === 0)}>
              {sampleDate(locale, { weekday: "short", day: "numeric" }, day)}
            </span>
          ))}
        </div>
        <p className={label}>{t("extension:plan.time")}</p>
        <div className="flex flex-wrap gap-2">
          {sampleTimes.map((hours) => (
            <span key={hours} className={chip(hours === 0)}>
              {sampleDate(locale, { hour: "numeric" }, hours / 24)}
            </span>
          ))}
        </div>
        <p className="mt-2 text-base font-semibold">
          {t("extension:plan.where")}
        </p>
        <span className="border-input flex min-h-[46px] items-center gap-2.5 rounded-xl border px-3 text-[15px]">
          <Icons.MapPin className="text-muted-foreground size-4" />
          {t("marketing:sample.place")}
        </span>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3">
          <p className="text-base font-semibold">
            {t("extension:plan.summary")}
          </p>
          <span className="flex items-center gap-1 text-xs font-medium">
            <Icons.Clock className="size-3" />
            {t("extension:plan.unconfirmed")}
          </span>
        </div>
        <div className="bg-draft text-draft-foreground rounded-[18px] px-4 py-3">
          <p className="font-bold">
            {sampleDate(locale, {
              weekday: "long",
              day: "numeric",
              month: "long",
              hour: "numeric",
              minute: "2-digit",
            })}
          </p>
          <p>{t("marketing:sample.place")}</p>
        </div>
        <div className="mt-1 grid gap-2 rounded-[20px] border px-3.5 pt-3 pb-3.5">
          <span className="flex items-center gap-1.5 text-[13px] font-bold">
            <Icons.Pencil className="size-4" />
            {t("extension:plan.invitationUnsent")}
          </span>
          <p className="border-draft-edge bg-draft text-draft-foreground rounded-[20px] rounded-ee-md border-[1.5px] px-3.5 py-2.5 text-[15px] leading-[22px] text-pretty">
            {t("marketing:sample.invite")}
          </p>
          <span className="bg-primary text-primary-foreground flex min-h-12 items-center justify-center gap-2 rounded-full text-[15px] font-bold">
            <Icons.SendHorizontal className="size-4 rtl:rotate-180" />
            {t("extension:chat.sendInvite")}
          </span>
          <p className={cn(label, "text-center")}>
            {t("extension:chat.sendNote")}
          </p>
        </div>
      </div>
      <PanelTabs />
    </div>
  );
};
