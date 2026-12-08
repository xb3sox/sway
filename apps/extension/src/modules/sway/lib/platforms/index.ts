import { tinder } from "./tinder";

import type { Platform, PlatformId } from "./types";

export type * from "./types";
export type { Site } from "./sites";
export { SITES, optionalSiteHosts, requiredSiteHosts } from "./sites";
export { waitFor } from "../tinder";

/** Every supported site, by id. */
export const PLATFORMS: Record<PlatformId, Platform> = { tinder };

/** The site data from before platforms existed belongs to. */
export const DEFAULT_PLATFORM: PlatformId = "tinder";

export const platformList = () => Object.values(PLATFORMS);

/** The platform whose site this URL is on, if any. */
export const platformFor = (url?: string) =>
  platformList().find((p) => p.matches(url));

/** The platform for this page; the default one when the URL is unknown. */
export const activePlatform = (url?: string) =>
  platformFor(url) ?? PLATFORMS[DEFAULT_PLATFORM];

/** Tab URL patterns of every platform (for chrome.tabs.query). */
export const platformTabUrls = () => platformList().flatMap((p) => p.tabUrls);
