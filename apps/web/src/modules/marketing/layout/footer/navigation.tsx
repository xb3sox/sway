"use client";

import { useTranslation } from "@workspace/i18n";
import { isExternal } from "@workspace/shared/utils";
import { Icons } from "@workspace/ui-web/components/icons";

import { pathsConfig } from "~/config/paths";
import { ConsentDialogLink } from "~/lib/consent/dialog-link";
import { ClientOnly } from "~/modules/common/client-only";
import { TurboLink } from "~/modules/common/turbo-link";
import { marketingLinks } from "~/modules/marketing/layout/links";

// YOVLO pages only: the starter's blog posts and demo pages stay hidden.
const links = [
  {
    label: "common:product",
    items: [
      ...marketingLinks.map(({ label, href }) => ({ title: label, href })),
      { title: "marketing:safety.label", href: pathsConfig.marketing.safety },
      // The header button leads to the waitlist before the store listing.
      { title: "common:signIn", href: pathsConfig.auth.login },
    ],
  },
  {
    label: "legal.label",
    items: [
      {
        title: "legal.privacy",
        href: pathsConfig.marketing.legal("privacy-policy"),
      },
      {
        title: "legal.cookiePolicy",
        href: pathsConfig.marketing.legal("cookie-policy"),
      },
      {
        title: "legal.terms",
        href: pathsConfig.marketing.legal("terms-and-conditions"),
      },
      {
        title: "legal.refund",
        href: pathsConfig.marketing.legal("refund-policy"),
      },
      {
        title: "legal.cookies",
        component: ConsentDialogLink,
      },
    ],
  },
] as const;

export const FooterNavigation = () => {
  const { t } = useTranslation(["common", "marketing", "billing"]);

  return (
    <div className="grid grid-cols-2 gap-8 sm:gap-16">
      {links.map((link) => (
        <div className="flex min-w-0 flex-col gap-3" key={link.label}>
          <h2 className="text-foreground text-sm font-semibold">
            {t(link.label)}
          </h2>
          <nav aria-label={t(link.label)}>
            <ul className="flex flex-col">
              {link.items.map((item) => (
                <li
                  key={item.title}
                  className="text-muted-foreground [&_a:hover]:text-foreground [&_button:hover]:text-foreground relative text-sm [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_a]:transition-colors [&_a]:duration-150 [&_button]:min-h-11 [&_button]:text-start [&_button]:transition-colors [&_button]:duration-150"
                >
                  {"component" in item ? (
                    // c15t renders nothing server-side — client-only, or
                    // hydration mismatches the whole document (#418).
                    <ClientOnly>
                      <item.component className="cursor-pointer">
                        {t(item.title)}
                      </item.component>
                    </ClientOnly>
                  ) : (
                    <TurboLink href={item.href}>
                      {t(item.title)}
                      {isExternal(item.href) && (
                        <Icons.ArrowUpRight className="ms-0.5 inline size-3 rtl:-scale-x-100" />
                      )}
                    </TurboLink>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        </div>
      ))}
    </div>
  );
};
