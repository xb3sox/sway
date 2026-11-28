import { hasAuto, storage, withoutAuto } from "./storage";

import type { Settings } from "./storage";

/** Remote kill switches; `true` = allowed (the default). */
export interface KillSwitches {
  automation: boolean;
  photos: boolean;
}

/**
 * What a switched-off flag changes in the settings, or null when nothing
 * does. Automation off: nothing runs on its own ("auto" becomes "ask").
 */
export const killSwitchPatch = (
  settings: Pick<Settings, "actions" | "usePhotos">,
  flags: KillSwitches,
): Partial<Settings> | null => {
  const patch: Partial<Settings> = {
    ...(!flags.automation &&
      hasAuto(settings.actions) && { actions: withoutAuto(settings.actions) }),
    ...(!flags.photos && settings.usePhotos && { usePhotos: false }),
  };
  return Object.keys(patch).length ? patch : null;
};

/**
 * Writes a switched-off flag into the saved settings. The Tinder tab reads
 * only settings on every tick, so its next tick stops.
 */
export const applyKillSwitches = async (flags: KillSwitches) => {
  const patch = killSwitchPatch(await storage.getSettings(), flags);
  if (patch) await storage.setSettings(patch);
  return patch;
};
