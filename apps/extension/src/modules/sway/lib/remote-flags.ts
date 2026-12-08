import { Flag } from "@workspace/flags";

import { storage } from "./storage";

import type { FlagsClient } from "@workspace/flags-extension/client";

/** Public kill-switch endpoint on the site (no auth, no user data sent). */
export const FLAGS_PATH = "/api/sway/flags";

/**
 * One kill-switch check: fetch, then store. A failed fetch throws before
 * anything is written, so the last known values stay (an Off stays off); a
 * fresh install with no answer yet keeps the defaults (both on).
 */
export const checkKillSwitches = async (flags: FlagsClient) => {
  await flags.refresh();
  const [automation, photos, known] = await Promise.all([
    flags.getBooleanFlag(Flag.SWAY_AUTOMATION, true),
    flags.getBooleanFlag(Flag.SWAY_PHOTO_OPENERS, true),
    storage.getKillSwitches(),
  ]);
  // A flag missing from the answer keeps its last value.
  await storage.setKillSwitches({
    automation: automation ?? known.automation,
    photos: photos ?? known.photos,
  });
};
