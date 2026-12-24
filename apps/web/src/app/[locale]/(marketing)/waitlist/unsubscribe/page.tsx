import * as z from "zod";

import { getTranslation } from "~/lib/i18n";
import { getMetadata } from "~/lib/metadata";
import {
  Section,
  SectionDescription,
  SectionHeader,
  SectionTitle,
} from "~/modules/marketing/layout/section";
import { Unsubscribe } from "~/modules/marketing/waitlist/unsubscribe";

export const generateMetadata = getMetadata({
  title: "marketing:waitlist.unsubscribe.title",
  description: "marketing:waitlist.unsubscribe.description",
});

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { t } = await getTranslation({ ns: "marketing" });
  const token = z.uuid().safeParse((await searchParams).token);

  return (
    <Section>
      <SectionHeader>
        <SectionTitle as="h1">{t("waitlist.unsubscribe.title")}</SectionTitle>
        <SectionDescription className="max-w-xl">
          {token.success
            ? t("waitlist.unsubscribe.description")
            : t("waitlist.unsubscribe.invalid")}
        </SectionDescription>
      </SectionHeader>

      {token.success ? <Unsubscribe token={token.data} /> : null}
    </Section>
  );
}
