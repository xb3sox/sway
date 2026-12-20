import { usePathname } from "next/navigation";

import { config, useTranslation } from "@workspace/i18n";
import { cn } from "@workspace/ui";

import { TurboLink } from "~/modules/common/turbo-link";

import { NAVIGATION_NAMESPACES } from "./types";

import type { NavigationProps } from "./types";

export const Navigation = ({ links }: NavigationProps) => {
  const { t } = useTranslation(NAVIGATION_NAMESPACES);
  const isActive = useIsActive();
  return (
    <nav aria-label={t("common:menu")} className="hidden md:block">
      <ul className="flex items-center gap-1">
        {links.map((link) => (
          <li key={link.href}>
            <TurboLink
              href={link.href}
              aria-current={isActive(link.href) ? "page" : undefined}
              className={navLinkClassName}
            >
              {t(link.label)}
            </TurboLink>
          </li>
        ))}
      </ul>
    </nav>
  );
};

export const navLinkClassName = cn(
  "text-muted-foreground hover:text-foreground hover:bg-muted inline-flex min-h-11 items-center rounded-[10px] px-4 text-sm font-medium transition-colors duration-150",
  "focus-visible:ring-ring/50 outline-none focus-visible:ring-[3px]",
  "aria-[current=page]:text-foreground",
);

/** Matches a link to the current page, ignoring the locale prefix. */
export const useIsActive = () => {
  const pathname = usePathname();
  const path =
    pathname.replace(
      new RegExp(`^/(${config.locales.join("|")})(?=/|$)`),
      "",
    ) || "/";
  return (href: string) => path === href || path.startsWith(`${href}/`);
};
