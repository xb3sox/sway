import type { PlatformId } from "./types";

/** What the manifest and the panel need to know about a site, without its DOM code. */
export interface Site {
  id: PlatformId;
  /** Shown to the user ("Open Tinder"). */
  name: string;
  /** Site origin, e.g. https://tinder.com. */
  origin: string;
  /** Tab URL patterns; also its host permissions. */
  tabUrls: string[];
  /**
   * false: granted at install (the launch site). true: an optional host
   * permission, asked only when the user turns the site on.
   */
  optional: boolean;
}

/** Every site, by id. Pure data: the manifest (wxt.config.ts) reads it too. */
export const SITES: Record<PlatformId, Site> = {
  tinder: {
    id: "tinder",
    name: "Tinder",
    origin: "https://tinder.com",
    tabUrls: ["https://tinder.com/*", "https://*.tinder.com/*"],
    optional: false,
  },
};

const siteList = () => Object.values(SITES);

/** Host permissions granted at install. */
export const requiredSiteHosts = () =>
  siteList()
    .filter((s) => !s.optional)
    .flatMap((s) => s.tabUrls);

/** Host permissions asked on enable, never at install. */
export const optionalSiteHosts = () =>
  siteList()
    .filter((s) => s.optional)
    .flatMap((s) => s.tabUrls);
