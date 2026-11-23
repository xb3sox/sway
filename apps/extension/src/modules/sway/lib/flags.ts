import { useEffect } from "react";

import { Flag, useBooleanFlagValue } from "@workspace/flags";

import { useSettings } from "./hooks";
import { hasAuto, storage, withoutAuto } from "./storage";

/** Remote kill switches (default on). Evaluated in the panel. */
export const useSwayFlags = () => ({
  automation: useBooleanFlagValue(Flag.SWAY_AUTOMATION, true),
  photos: useBooleanFlagValue(Flag.SWAY_PHOTO_OPENERS, true),
});

/**
 * Applies a switched-off flag to the saved settings, so the Tinder tab (which
 * reads only settings) stops too. Runs while the panel is open.
 */
export const useFlagGuards = () => {
  const { automation, photos } = useSwayFlags();
  const { actions, usePhotos } = useSettings();

  useEffect(() => {
    if (!automation && hasAuto(actions)) {
      void storage.setSettings({ actions: withoutAuto(actions) });
    }
  }, [automation, actions]);

  useEffect(() => {
    if (!photos && usePhotos) void storage.setSettings({ usePhotos: false });
  }, [photos, usePhotos]);
};
