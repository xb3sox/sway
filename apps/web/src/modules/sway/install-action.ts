import { pathsConfig } from "~/config/paths";

import type { StoreLink } from "~/modules/marketing/install/stores";

export type InstallAction =
  | {
      external: true;
      href: string;
      label: `getExtension.${StoreLink["store"]}`;
    }
  | { external: false; href: string; label: "getExtension.waitlist" };

/** Store listing when one is configured, otherwise the waitlist. */
export const getInstallAction = (links: StoreLink[]): InstallAction => {
  const [first] = links;

  return first
    ? {
        external: true,
        href: first.href,
        label: `getExtension.${first.store}`,
      }
    : {
        external: false,
        href: pathsConfig.marketing.waitlist,
        label: "getExtension.waitlist",
      };
};
