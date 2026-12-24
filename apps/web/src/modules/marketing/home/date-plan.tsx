import Image from "next/image";

import { Icons } from "@workspace/ui-web/icons";

import { getTranslation } from "~/lib/i18n";
import {
  datePlanPhoto,
  datePlanPoints,
} from "~/modules/marketing/home/content";
import { Section, SectionBadge } from "~/modules/marketing/layout/section";

const pointIcons = {
  when: Icons.Calendar,
  where: Icons.MapPin,
  invite: Icons.SendHorizontal,
} as const;

/** The panel's date planner, told with one editorial photograph. */
export const DatePlan = async () => {
  const { t } = await getTranslation({ ns: "marketing" });

  return (
    <Section id="date-planning">
      <div className="grid w-full max-w-5xl grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16">
        <div className="mx-auto w-full max-w-sm lg:max-w-none">
          <div className="bg-peach relative aspect-[4/5] overflow-hidden rounded-[2rem] rounded-ss-[5rem] rounded-ee-[5rem]">
            <Image
              src={datePlanPhoto.src}
              alt={t("datePlan.photo")}
              width={datePlanPhoto.width}
              height={datePlanPhoto.height}
              sizes="(max-width: 1024px) 384px, 460px"
              className="size-full object-cover"
            />
          </div>
        </div>

        <div className="flex flex-col items-start gap-6">
          <SectionBadge>{t("datePlan.label")}</SectionBadge>
          <h2 className="max-w-xl text-4xl leading-[1.05] font-bold tracking-[-0.03em] text-balance md:text-5xl rtl:leading-tight rtl:tracking-normal">
            {t("datePlan.title")}
          </h2>
          <p className="text-muted-foreground max-w-xl text-pretty lg:text-lg">
            {t("datePlan.description")}
          </p>
          <ul className="flex w-full max-w-xl flex-col gap-4">
            {datePlanPoints.map((point) => {
              const Icon = pointIcons[point];
              return (
                <li key={point} className="flex items-start gap-4">
                  <span className="bg-peach text-on-tint flex size-9 shrink-0 items-center justify-center rounded-full">
                    <Icon
                      aria-hidden="true"
                      className="size-4 rtl:-scale-x-100"
                    />
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <h3 className="text-lg leading-tight font-semibold">
                      {t(`datePlan.points.${point}.title`)}
                    </h3>
                    <p className="text-muted-foreground text-pretty">
                      {t(`datePlan.points.${point}.body`)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </Section>
  );
};
