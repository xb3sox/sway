import { PostHog } from "posthog-js/dist/module.no-external";
import { v7 as uuidv7 } from "uuid";

import { hasTechnicalAndInteractionConsent } from "../data-collection";
import { env } from "./env";

import type { AnalyticsProviderClientStrategy } from "@workspace/analytics";

const posthog = new PostHog();
/** A signed-out reset asked for before PostHog started: applied on start. */
let resetOnStart = false;

export async function getSharedDistinctId() {
  const stored = await chrome.storage.local.get(["posthog_distinct_id"]);
  if (stored.posthog_distinct_id) {
    return stored.posthog_distinct_id as string;
  }

  const distinctId = uuidv7();
  await chrome.storage.local.set({ posthog_distinct_id: distinctId });
  return distinctId;
}

const init = async () => {
  if (posthog.__loaded) {
    return;
  }

  const distinctID = await getSharedDistinctId();
  posthog.init(env.VITE_POSTHOG_KEY, {
    bootstrap: {
      distinctID,
    },
    api_host: env.VITE_POSTHOG_HOST,
    autocapture: false,
    capture_pageleave: false,
    capture_pageview: false,
    disable_external_dependency_loading: true,
    persistence: "localStorage",
  });
  // A stored identity from an earlier account must not outlive a sign-out.
  if (resetOnStart) {
    resetOnStart = false;
    posthog.reset();
  }
};

export const strategy = {
  track: (name, params) => {
    void (async () => {
      if (!(await hasTechnicalAndInteractionConsent())) {
        return;
      }

      await init();
      posthog.capture(name, params);
    })();
  },
  identify: (userId, traits) => {
    void (async () => {
      if (!(await hasTechnicalAndInteractionConsent())) {
        return;
      }
      await init();
      posthog.identify(userId, traits);
    })();
  },
  // Starting PostHog just to reset it would contact PostHog before the user
  // opted in: before start, the reset waits for the start instead.
  reset: () => {
    if (posthog.__loaded) posthog.reset();
    else resetOnStart = true;
  },
} satisfies Omit<AnalyticsProviderClientStrategy, "Provider">;
