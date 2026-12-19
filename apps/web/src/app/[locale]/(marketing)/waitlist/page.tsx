import { getTranslation } from "~/lib/i18n";
import { getMetadata } from "~/lib/metadata";
import {
  Section,
  SectionBadge,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "~/modules/marketing/layout/section";
import { WaitlistForm } from "~/modules/marketing/waitlist/form";

export const generateMetadata = getMetadata({
  title: "marketing:waitlist.label",
  description: "marketing:waitlist.description",
});

export default async function WaitlistPage() {
  const { t } = await getTranslation({ ns: "marketing" });

  return (
    <Section className="min-h-[calc(100svh-4rem)] justify-center">
      <SectionHeader>
        <SectionBadge>{t("waitlist.label")}</SectionBadge>
        <SectionTitle as="h1">{t("waitlist.title")}</SectionTitle>
        <SectionDescription className="max-w-xl">
          {t("waitlist.subtitle")}
        </SectionDescription>
      </SectionHeader>

      <div className="bg-card w-full max-w-lg rounded-2xl border p-4 sm:p-6">
        <WaitlistForm />
      </div>
    </Section>
  );
}
