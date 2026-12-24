"use client";

import { useTranslation } from "@workspace/i18n";
import { cn } from "@workspace/ui";
import { buttonVariants } from "@workspace/ui-web/button";

import { appConfig } from "~/config/app";
import { pathsConfig } from "~/config/paths";
import { TurboLink } from "~/modules/common/turbo-link";
import { getInstallAction } from "~/modules/yovlo/install-action";

import type { Session } from "~/lib/auth/client";

/** Signed out: the waitlist until a store listing is set, then sign in. */
export const CtaButton = ({
  initialSession,
  ...props
}: Omit<React.ComponentProps<typeof TurboLink>, "href"> & {
  /** From the server: marketing pages do not load the auth client (#290). */
  initialSession: Session | null;
}) => {
  const { t } = useTranslation(["common", "marketing"]);
  const session = initialSession;
  const install = getInstallAction(appConfig.stores);

  return (
    <TurboLink
      {...props}
      href={
        session?.session
          ? pathsConfig.dashboard.user.index
          : install.external
            ? pathsConfig.auth.login
            : install.href
      }
      className={cn(buttonVariants(), props.className)}
    >
      {session?.session
        ? t("dashboard")
        : install.external
          ? t("cta.button")
          : t(install.label)}
    </TurboLink>
  );
};
