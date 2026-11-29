import { useEffect } from "react";

import { Flag, useBooleanFlagValue } from "@workspace/flags";

import { useSettings } from "./hooks";
import { killSwitchPatch, storage } from "./storage";

/** Remote kill switches (default on), as the panel sees them. */
export const useSwayFlags = () => ({
  automation: useBooleanFlagValue(Flag.SWAY_AUTOMATION, true),
  photos: useBooleanFlagValue(Flag.SWAY_PHOTO_OPENERS, true),
});

/**
 * Applies a switched-off flag to the saved settings while the panel is open,
 * so its pickers show it. Automation obeys the flags without it: the
 * background stores them and every settings read applies them.
 */
export const useFlagGuards = () => {
  const { automation, photos } = useSwayFlags();
  const { actions, usePhotos } = useSettings();

  useEffect(() => {
    if (!killSwitchPatch({ actions, usePhotos }, { automation, photos }))
      return;
    // Patch the freshest saved settings, not this render's (a newer Off stays).
    void storage.getSavedSettings().then((saved) => {
      const patch = killSwitchPatch(saved, { automation, photos });
      return patch && storage.setSettings(patch);
    });
  }, [automation, photos, actions, usePhotos]);
};
