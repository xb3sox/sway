import { pathsConfig } from "~/config/paths";

/**
 * The public site's own pages: YOVLO pages only. The waitlist is a button,
 * shown while no store listing is set (`getInstallAction`), never a menu link.
 */
export const marketingLinks = [
  {
    label: "billing:pricing.label",
    href: pathsConfig.marketing.pricing,
  },
  {
    label: "marketing:contact.label",
    href: pathsConfig.marketing.contact,
  },
] as const;
