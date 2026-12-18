import { Icons } from "@workspace/ui-web/icons";

import { pathsConfig } from "~/config/paths";
import { getTranslation } from "~/lib/i18n";
import { TurboLink } from "~/modules/common/turbo-link";
import { leavesItems, staysItems } from "~/modules/marketing/home/content";
import {
  Section,
  SectionBadge,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "~/modules/marketing/layout/section";

export const Privacy = async () => {
  const { t } = await getTranslation({ ns: "marketing" });

  return (
    <Section id="privacy" className="gap-12 lg:gap-16">
      <SectionHeader>
        <SectionBadge>{t("dataFlow.label")}</SectionBadge>
        <SectionTitle>{t("dataFlow.title")}</SectionTitle>
        <SectionDescription>{t("dataFlow.description")}</SectionDescription>
      </SectionHeader>

      <div className="bg-card grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-2xl border md:grid-cols-2">
        <div className="flex flex-col gap-5 p-6 md:p-10">
          <h3 className="flex items-center gap-3 text-lg font-semibold">
            <span className="bg-peach text-primary flex size-9 items-center justify-center rounded-full">
              <Icons.Lock aria-hidden="true" className="size-4" />
            </span>
            {t("dataFlow.stays.title")}
          </h3>
          <ul className="flex flex-col gap-3">
            {staysItems.map((item) => (
              <li key={item} className="flex gap-3">
                <Icons.Check
                  aria-hidden="true"
                  className="text-primary mt-1 size-4 shrink-0"
                />
                {t(`dataFlow.stays.items.${item}`)}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-5 border-t p-6 md:border-s md:border-t-0 md:p-10">
          <h3 className="flex items-center gap-3 text-lg font-semibold">
            <span className="bg-muted text-muted-foreground flex size-9 items-center justify-center rounded-full">
              <Icons.Send aria-hidden="true" className="size-4" />
            </span>
            {t("dataFlow.leaves.title")}
          </h3>
          <ul className="text-muted-foreground flex flex-col gap-3">
            {leavesItems.map((item) => (
              <li key={item} className="flex gap-3">
                <Icons.ArrowUpRight
                  aria-hidden="true"
                  className="mt-1 size-4 shrink-0 rtl:-scale-x-100"
                />
                {t(`dataFlow.leaves.items.${item}`)}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <TurboLink
        href={pathsConfig.marketing.legal("privacy-policy")}
        className="text-muted-foreground hover:text-foreground -mt-4 text-sm underline underline-offset-4"
      >
        {t("dataFlow.link")}
      </TurboLink>
    </Section>
  );
};
