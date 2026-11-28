import { useEffect } from "react";

import { Flag, useBooleanFlagValue } from "@workspace/flags";

import { useSettings } from "./hooks";
import { killSwitchPatch } from "./kill-switch";
import { storage } from "./storage";

/** Remote kill switches (default on), as the panel sees them. */
export const useSwayFlags = () => ({
  automation: useBooleanFlagValue(Flag.SWAY_AUTOMATION, true),
  photos: useBooleanFlagValue(Flag.SWAY_PHOTO_OPENERS, true),
});

/**
 * Applies a switched-off flag to the saved settings while the panel is open.
 * The background does the same when the panel is closed.
 */
export const useFlagGuards = () => {
  const { automation, photos } = useSwayFlags();
  const { actions, usePhotos } = useSettings();

  useEffect(() => {
    const patch = killSwitchPatch(
      { actions, usePhotos },
      { automation, photos },
    );
    if (patch) void storage.setSettings(patch);
  }, [automation, photos, actions, usePhotos]);
};
