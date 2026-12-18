"use client";

import { ConsentDialogLink } from "@c15t/nextjs";

import { useTranslation } from "@workspace/i18n";
import { isExternal } from "@workspace/shared/utils";
import { Icons } from "@workspace/ui-web/components/icons";

import { pathsConfig } from "~/config/paths";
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
    <div className="mt-1 grid w-full max-w-200 grid-cols-2 gap-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4">
      {links.map((link) => (
        <div className="flex w-full flex-col gap-5" key={link.label}>
          <h2 className="text-foreground text-sm font-medium">
            {t(link.label)}
          </h2>
          <nav aria-label={t(link.label)}>
            <ul className="-my-1 flex flex-col">
              {link.items.map((item) => (
                <li
                  key={item.title}
                  className="text-muted-foreground hover:text-foreground relative text-sm transition-colors [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_button]:min-h-11"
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
                        <Icons.ArrowUpRight className="-mt-1 inline size-2.5" />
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
