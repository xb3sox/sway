"use client";

import { usePathname } from "next/navigation";

import { useTranslation } from "@workspace/i18n";
import { cn } from "@workspace/ui";
import { Icons } from "@workspace/ui-web/icons";

import { pathsConfig } from "~/config/paths";
import { TurboLink } from "~/modules/common/turbo-link";

const paths = pathsConfig.dashboard.user.settings;

export default function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { t } = useTranslation("common");
  const current = usePathname();
  const items = [
    { href: paths.index, name: "general", Icon: Icons.UserRound },
    { href: paths.security, name: "security", Icon: Icons.ShieldCheck },
    { href: paths.billing, name: "billing", Icon: Icons.CreditCard },
  ] as const;
  return (
    <>
      <nav
        aria-label={t("settings")}
        className="flex min-w-0 gap-1 overflow-x-auto border-b"
      >
        {items.map(({ href, name, Icon }) => {
          const active = current.endsWith(href);
          return (
            <TurboLink
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "text-muted-foreground flex shrink-0 items-center gap-2 border-b-2 border-transparent px-3 py-3 text-sm",
                active && "border-foreground text-foreground font-semibold",
              )}
            >
              <Icon className="size-4" aria-hidden />
              {t(name)}
            </TurboLink>
          );
        })}
      </nav>
      {children}
    </>
  );
}
