import { useEffect } from "react";

import { track } from "@workspace/analytics-extension";

import { useActivity } from "./hooks";
import { countSince, storage } from "./storage";

/** SWAY's analytics events. Counts and modes only: never names or chat text. */
export const SwayEvent = {
  ACTIVITY: "sway_activity",
  ONBOARDED: "sway_onboarded",
  MODE_CHANGED: "sway_mode_changed",
} as const;

export type SwayEvent = (typeof SwayEvent)[keyof typeof SwayEvent];

export const trackEvent = (
  event: SwayEvent,
  data?: Record<string, string | number | boolean>,
) => track(event, data);

/**
 * Sends what happened since the last flush (the Tinder tab logs activity while
 * the panel is closed; analytics runs in the panel only).
 */
export const useActivityTracking = () => {
  const activity = useActivity();

  useEffect(() => {
    const newest = activity[0]?.at;
    if (!newest) return;

    void (async () => {
      const since = await storage.getTrackedAt();
      if (newest <= since) return;
      await storage.setTrackedAt(newest);
      for (const row of countSince(activity, since)) {
        trackEvent(SwayEvent.ACTIVITY, row);
      }
    })();
  }, [activity]);
};
