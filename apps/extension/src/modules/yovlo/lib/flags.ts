import { useEffect } from "react";

import { useKillSwitches, useRegionAllows, useSavedSettings } from "./hooks";
import { killSwitchPatch, storage } from "./storage";

/**
 * What the panel may offer: the remote kill switches as the background last
 * stored them, and automatic actions only where `region` allows them.
 */
export const useYovloFlags = () => {
  const flags = useKillSwitches();
  const region = useRegionAllows();
  return { ...flags, automation: flags.automation && region, region };
};

/**
 * Applies a switched-off flag to the saved settings while the panel is open,
 * so its pickers show it. Automation obeys the flags without it: the
 * background stores them and every settings read applies them.
 * Only what the server said counts here, never a missing or old region
 * answer: that would end Autopilot for good after a short network error.
 */
export const useFlagGuards = () => {
  const { automation, photos } = useKillSwitches();
  const { actions, usePhotos } = useSavedSettings();

  useEffect(() => {
    if (!killSwitchPatch({ actions, usePhotos }, { automation, photos }))
      return;
    // Patch the freshest saved settings, not this render's (a newer Off stays).
    void (async () => {
      const [saved, region] = await Promise.all([
        storage.getSavedSettings(),
        storage.getAutoRegion(),
      ]);
      const patch = killSwitchPatch(saved, { automation, photos });
      if (!patch) return;
      if (patch.actions && region?.allowed === false)
        await storage.setCopilotNotice(true);
      await storage.setSettings(patch);
    })();
  }, [automation, photos, actions, usePhotos]);
};
