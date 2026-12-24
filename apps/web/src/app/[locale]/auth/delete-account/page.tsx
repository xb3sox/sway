import { headers } from "next/headers";

import { LinkKind, LinkReason } from "@workspace/auth";
import { getHeldDeleteLink } from "@workspace/auth/server";
import { buttonVariants } from "@workspace/ui-web/button";

import { pathsConfig } from "~/config/paths";
import { getSession } from "~/lib/auth/server";
import { getTranslation } from "~/lib/i18n";
import { getMetadata } from "~/lib/metadata";
import { AuthHeader } from "~/modules/auth/layout/header";
import { ConfirmDeletion } from "~/modules/auth/link/confirm-deletion";
import { LinkProblem } from "~/modules/auth/link/link-problem";
import { TurboLink } from "~/modules/common/turbo-link";

export const generateMetadata = getMetadata({
  title: "auth:account.delete.title",
});

/** Where a delete link leads when its owner isn't signed in here. */
const DeleteAccount = async () => {
  const [link, session] = await Promise.all([
    headers().then(getHeldDeleteLink),
    getSession(),
  ]);

  if (!link) {
    return (
      <LinkProblem
        kind={LinkKind.DELETE_ACCOUNT}
        reason={LinkReason.SPENT}
        isSignedIn={!!session?.user}
      />
    );
  }

  if (!session?.user) {
    const { t } = await getTranslation({ ns: "auth" });
    const params = new URLSearchParams({
      redirectTo: pathsConfig.auth.deleteAccount,
    });
    return (
      <>
        <AuthHeader
          title={t("link.delete.signIn.title")}
          description={t("link.delete.signIn.description")}
        />
        <TurboLink
          href={`${pathsConfig.auth.login}?${params}`}
          className={buttonVariants({ size: "lg" })}
        >
          {t("login.cta")}
        </TurboLink>
      </>
    );
  }

  return session.user.id === link.ownerId ? (
    <ConfirmDeletion token={link.token} email={session.user.email} />
  ) : (
    <LinkProblem
      kind={LinkKind.DELETE_ACCOUNT}
      reason={LinkReason.WRONG_ACCOUNT}
      isSignedIn
    />
  );
};

export default DeleteAccount;
