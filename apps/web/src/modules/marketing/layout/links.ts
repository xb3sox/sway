import { pathsConfig } from "~/config/paths";

/**
 * The public site's own pages: YOVLO pages only. The starter's blog posts
 * and demo pages (waitlist) stay hidden.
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
