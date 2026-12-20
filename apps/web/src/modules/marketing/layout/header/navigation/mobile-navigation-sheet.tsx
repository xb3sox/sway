import { useTranslation } from "@workspace/i18n";
import { cn } from "@workspace/ui";
import { Sheet, SheetContent } from "@workspace/ui-web/sheet";

import { TurboLink } from "~/modules/common/turbo-link";
import { CtaButton } from "~/modules/marketing/layout/cta-button";

import { navLinkClassName, useIsActive } from "./navigation";
import { NAVIGATION_NAMESPACES } from "./types";

import type { NavigationProps } from "./types";
import type { Session } from "~/lib/auth/client";

export interface MobileNavigationSheetProps extends NavigationProps {
  readonly initialSession: Session | null;
  readonly open: boolean;
  readonly onOpenChange: React.ComponentProps<typeof Sheet>["onOpenChange"];
  /** Closes the menu after a link is followed. */
  readonly onClose: () => void;
}

/** The menu sheet. Loaded on the first tap of the menu button (#290). */
export default function MobileNavigationSheet({
  links,
  initialSession,
  open,
  onOpenChange,
  onClose,
}: MobileNavigationSheetProps) {
  const { t } = useTranslation(NAVIGATION_NAMESPACES);
  const isActive = useIsActive();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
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
                  onClick={onClose}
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
}
