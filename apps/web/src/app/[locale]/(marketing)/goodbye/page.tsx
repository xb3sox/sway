import { buttonVariants } from "@workspace/ui-web/button";

import { pathsConfig } from "~/config/paths";
import { getTranslation } from "~/lib/i18n";
import { getMetadata } from "~/lib/metadata";
import { TurboLink } from "~/modules/common/turbo-link";
import { FeedbackForm } from "~/modules/marketing/goodbye/feedback-form";
import {
  Section,
  SectionBadge,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "~/modules/marketing/layout/section";

import env from "../../../../../env.config";

export const generateMetadata = getMetadata({
  title: "marketing:goodbye.label",
  description: "marketing:goodbye.description",
});

export default async function GoodbyePage() {
  const { t } = await getTranslation({ ns: "marketing" });
  return (
    <Section>
      <SectionHeader>
        <SectionBadge>{t("goodbye.label")}</SectionBadge>
        <SectionTitle as="h1">{t("goodbye.title")}</SectionTitle>
        <SectionDescription>{t("goodbye.description")}</SectionDescription>
      </SectionHeader>

      <div className="w-full max-w-lg">
        <FeedbackForm supportEmail={env.CONTACT_EMAIL} />
      </div>

      <div className="flex w-full max-w-lg flex-col items-center gap-3 text-center">
        <h2 className="text-lg font-semibold">{t("goodbye.delete.title")}</h2>
        <p className="text-muted-foreground text-sm">
          {t("goodbye.delete.description")}
        </p>
        <TurboLink
          href={pathsConfig.dashboard.user.settings.index}
          className={buttonVariants({ variant: "outline" })}
        >
          {t("goodbye.delete.cta")}
        </TurboLink>
      </div>
    </Section>
  );
}
