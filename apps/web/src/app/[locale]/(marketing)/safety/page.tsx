import { buttonVariants } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { pathsConfig } from "~/config/paths";
import { getTranslation } from "~/lib/i18n";
import { getMetadata } from "~/lib/metadata";
import { TurboLink } from "~/modules/common/turbo-link";
import {
  Section,
  SectionBadge,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "~/modules/marketing/layout/section";
import { safetySections } from "~/modules/marketing/safety/content";

export const generateMetadata = getMetadata({
  title: "marketing:safety.title",
  description: "marketing:safety.description",
});

export default async function SafetyPage() {
  const { t } = await getTranslation({ ns: "marketing" });
  return (
    <Section>
      <SectionHeader>
        <SectionBadge>{t("safety.label")}</SectionBadge>
        <SectionTitle as="h1">{t("safety.title")}</SectionTitle>
        <SectionDescription>{t("safety.description")}</SectionDescription>
      </SectionHeader>

      <div className="flex w-full max-w-3xl flex-col gap-8">
        <div className="bg-card divide-y rounded-xl border">
          {safetySections.map((key) => {
            const Icon = sectionIcons[key];
            return (
              <section
                key={key}
                className="flex flex-col gap-4 p-6 sm:flex-row sm:gap-5 md:p-8"
              >
                <span
                  aria-hidden="true"
                  className="bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-lg"
                >
                  <Icon className="size-5" />
                </span>
                <div className="flex flex-col gap-2">
                  <h2 className="text-lg font-semibold">
                    {t(`safety.${key}.title`)}
                  </h2>
                  <p className="text-muted-foreground text-pretty">
                    {t(`safety.${key}.body`)}
                  </p>
                </div>
              </section>
            );
          })}
        </div>

        <TurboLink
          href={pathsConfig.marketing.contact}
          className={buttonVariants({
            variant: "outline",
            className: "self-start",
          })}
        >
          {t("safety.report.cta")}
        </TurboLink>
      </div>
    </Section>
  );
}

const sectionIcons = {
  does: Icons.MessageCircle,
  doesNot: Icons.Hand,
  control: Icons.Pause,
  device: Icons.Lock,
  risk: Icons.TriangleAlert,
  lower: Icons.ShieldCheck,
  report: Icons.Eye,
} satisfies Record<(typeof safetySections)[number], typeof Icons.Lock>;
