import { useEffect } from "react";

import {
  useAutoRegion,
  useKillSwitches,
  useRegionAllows,
  useSavedSettings,
} from "./hooks";
import { isFreshNo, killSwitchPatch, storage } from "./storage";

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
 * Only what the server just said counts here, never a missing or old region
 * answer: after a trip or a network error that would end Autopilot for good.
 */
export const useFlagGuards = () => {
  const { automation, photos } = useKillSwitches();
  const { actions, usePhotos } = useSavedSettings();
  const region = useAutoRegion();

  useEffect(() => {
    const mayBeOff = {
      automation: automation && region?.allowed !== false,
      photos,
    };
    if (!killSwitchPatch({ actions, usePhotos }, mayBeOff)) return;
    // Read again in this order, not from this render: a new yes is saved after
    // its switches, so with a yes the switches are never an old country's.
    void (async () => {
      const answer = await storage.getAutoRegion();
      const flags = await storage.getKillSwitches();
      // Where automation is off by country, the switch says nothing itself.
      const isOff =
        answer?.allowed === false ? isFreshNo(answer) : !flags.automation;
      // The freshest saved settings too (a newer Off stays).
      const saved = await storage.getSavedSettings();
      const patch = killSwitchPatch(saved, {
        automation: !isOff,
        photos: flags.photos,
      });
      if (!patch) return;
      if (patch.actions && answer?.allowed === false)
        await storage.setCopilotNotice(true);
      await storage.setSettings(patch);
    })();
  }, [automation, photos, actions, usePhotos, region]);
};
