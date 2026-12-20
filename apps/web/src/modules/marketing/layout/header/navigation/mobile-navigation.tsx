import { useState } from "react";

import { useTranslation } from "@workspace/i18n";
import { cn } from "@workspace/ui";
import { Sheet, SheetContent, SheetTrigger } from "@workspace/ui-web/sheet";

import { TurboLink } from "~/modules/common/turbo-link";
import { CtaButton } from "~/modules/marketing/layout/cta-button";

import { Hamburger } from "./hamburger";
import { navLinkClassName, useIsActive } from "./navigation";
import { NAVIGATION_NAMESPACES } from "./types";

import type { NavigationProps } from "./types";
import type { Session } from "~/lib/auth/client";

export const MobileNavigation = ({
  links,
  initialSession,
}: NavigationProps & {
  initialSession: Session | null;
}) => {
  const { t } = useTranslation(NAVIGATION_NAMESPACES);
  const [open, setOpen] = useState(false);
  const isActive = useIsActive();

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={(props, state) => (
          <Hamburger open={state.open} className="md:hidden" {...props} />
        )}
      />
      <SheetContent
        side="top"
        showCloseButton={false}
        aria-label={t("common:menu")}
        className="z-30 gap-4 border-b px-6 pt-2 pb-6 shadow-none data-[side=top]:top-16"
        overlay={{ className: "top-16 z-30" }}
      >
        <nav aria-label={t("common:menu")}>
          <ul className="flex flex-col">
            {links.map((link) => (
              <li key={link.href}>
                <TurboLink
                  href={link.href}
                  aria-current={isActive(link.href) ? "page" : undefined}
                  className={cn(
                    navLinkClassName,
                    "text-foreground w-full px-3 text-base",
                  )}
                  onClick={() => setOpen(false)}
                >
                  {t(link.label)}
                </TurboLink>
              </li>
            ))}
          </ul>
        </nav>

        <CtaButton
          initialSession={initialSession}
          className="h-11 w-full text-base"
        />
      </SheetContent>
    </Sheet>
  );
};
