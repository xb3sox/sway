import { redirect } from "next/navigation";

import { buttonVariants } from "@workspace/ui-web/button";

import { pathsConfig } from "~/config/paths";
import { getSession } from "~/lib/auth/server";
import { getTranslation } from "~/lib/i18n";
import { getMetadata } from "~/lib/metadata";
import { AuthHeader } from "~/modules/auth/layout/header";
import { TurboLink } from "~/modules/common/turbo-link";

export const generateMetadata = getMetadata({
  title: "auth:link.delete.done.title",
});

const Deleted = async () => {
  // Deleting signs you out, so this account is still there.
  if ((await getSession())?.user) redirect(pathsConfig.dashboard.user.index);

  const { t } = await getTranslation({ ns: "auth" });

  return (
    <>
      <AuthHeader
        title={t("link.delete.done.title")}
        description={t("link.delete.done.description")}
      />
      <TurboLink
        href={pathsConfig.index}
        className={buttonVariants({ variant: "outline", size: "lg" })}
      >
        {t("link.delete.done.cta")}
      </TurboLink>
    </>
  );
};

export default Deleted;
