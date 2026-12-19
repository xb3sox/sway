import { buttonVariants } from "@workspace/ui-web/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@workspace/ui-web/empty";
import { Icons } from "@workspace/ui-web/icons";

import { pathsConfig } from "~/config/paths";
import { getTranslation } from "~/lib/i18n";
import { getMetadata } from "~/lib/metadata";
import { PageHeader } from "~/modules/common/layout/dashboard/page-header";
import { TurboLink } from "~/modules/common/turbo-link";

export const generateMetadata = getMetadata({
  title: "common:home",
  description: "dashboard:organization.home.description",
});

export default async function OrganizationPage({
  params,
}: {
  params: Promise<{ organization: string }>;
}) {
  const { organization } = await params;
  const { t } = await getTranslation({ ns: "organization" });

  return (
    <>
      <PageHeader
        title="dashboard:organization.home.title"
        description="dashboard:organization.home.description"
      />
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia>
            <Icons.UsersRound className="text-primary size-6" aria-hidden />
          </EmptyMedia>
          <EmptyTitle>{t("members.header.title")}</EmptyTitle>
          <EmptyDescription>{t("members.header.description")}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <TurboLink
            href={pathsConfig.dashboard.organization(organization).members}
            className={buttonVariants({ variant: "outline" })}
          >
            {t("members.title")}
          </TurboLink>
        </EmptyContent>
      </Empty>
    </>
  );
}
