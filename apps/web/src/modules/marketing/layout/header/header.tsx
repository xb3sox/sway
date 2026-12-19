"use client";

import { useTranslation } from "@workspace/i18n";
import { Icons } from "@workspace/ui-web/icons";

import { pathsConfig } from "~/config/paths";
import { ThemeControls } from "~/modules/common/theme";
import { TurboLink } from "~/modules/common/turbo-link";
import { CtaButton } from "~/modules/marketing/layout/cta-button";
import { marketingLinks } from "~/modules/marketing/layout/links";

import { MobileNavigation } from "./navigation/mobile-navigation";
import { Navigation } from "./navigation/navigation";

import type { Session } from "~/lib/auth/client";

export const Header = ({
  initialSession,
}: {
  initialSession: Session | null;
}) => {
  const { t } = useTranslation("common");
  return (
    <header className="bg-background sticky top-(--banner-height,0px) z-40 w-full border-b">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <TurboLink
            href={pathsConfig.index}
            className="focus-visible:ring-ring/50 -mx-2 flex min-h-11 shrink-0 items-center gap-2.5 rounded-[10px] px-2 outline-none focus-visible:ring-[3px]"
            aria-label={t("home")}
          >
            <Icons.Logo className="text-primary h-7" />
            <Icons.LogoText className="text-foreground h-3.5" />
          </TurboLink>

          <Navigation links={marketingLinks} />
        </div>

        <div className="flex items-center gap-1">
          <ThemeControls />
          <CtaButton
            className="ms-2 hidden h-11 md:inline-flex"
            initialSession={initialSession}
          />
          <MobileNavigation
            links={marketingLinks}
            initialSession={initialSession}
          />
        </div>
      </div>
    </header>
  );
};
