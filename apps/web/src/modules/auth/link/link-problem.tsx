"use client";

import { LinkKind, LinkReason } from "@workspace/auth";
import { useTranslation } from "@workspace/i18n";
import { buttonVariants } from "@workspace/ui-web/button";

import { pathsConfig } from "~/config/paths";
import { AuthHeader } from "~/modules/auth/layout/header";
import { TurboLink } from "~/modules/common/turbo-link";

import { SendNewLink } from "./send-new-link";
import { SwitchAccount } from "./switch-account";

import type { LinkProblem as Problem } from "@workspace/auth";

interface LinkProblemProps extends Problem {
  readonly isSignedIn?: boolean;
}

/** The one screen for an emailed link that doesn't work. */
export const LinkProblem = ({ isSignedIn, ...problem }: LinkProblemProps) => {
  const { t } = useTranslation("auth");
  const { kind, reason } = problem;
  const isOver = reason === LinkReason.EXPIRED || reason === LinkReason.SPENT;

  return (
    <>
      <AuthHeader
        title={t(`link.reason.${reason}.title`)}
        description={
          <>
            {t(`link.reason.${reason}.description`)}
            {isOver && ` ${t(`link.lifetime.${kind}`)}`}
          </>
        }
      />
      <NextStep {...problem} isSignedIn={isSignedIn} />
    </>
  );
};

const NextStep = ({
  kind,
  reason,
  redirectTo,
  isSignedIn,
}: LinkProblemProps) => {
  const { t } = useTranslation(["auth", "common"]);

  if (reason === LinkReason.DONE || reason === LinkReason.BUSY) {
    return (
      <TurboLink
        href={getLoginPath(redirectTo)}
        className={buttonVariants({ size: "lg" })}
      >
        {t("login.cta")}
      </TurboLink>
    );
  }

  if (reason === LinkReason.WRONG_ACCOUNT) {
    return (
      <SwitchAccount
        redirectTo={
          kind === LinkKind.DELETE_ACCOUNT
            ? pathsConfig.auth.deleteAccount
            : redirectTo
        }
      />
    );
  }

  if (reason === LinkReason.BLOCKED || kind === LinkKind.CHANGE_EMAIL) {
    return (
      <>
        <TurboLink
          href={pathsConfig.dashboard.user.settings.index}
          className={buttonVariants({ size: "lg" })}
        >
          {t("link.settings")}
        </TurboLink>
        {reason === LinkReason.BLOCKED && (
          <TurboLink
            href={pathsConfig.marketing.contact}
            className={buttonVariants({ size: "lg", variant: "outline" })}
          >
            {t("contactUs")}
          </TurboLink>
        )}
      </>
    );
  }

  return (
    <SendNewLink
      kind={kind}
      reason={reason}
      redirectTo={redirectTo}
      isSignedIn={isSignedIn}
    />
  );
};

const getLoginPath = (redirectTo?: string) =>
  redirectTo
    ? `${pathsConfig.auth.login}?${new URLSearchParams({ redirectTo })}`
    : pathsConfig.auth.login;
