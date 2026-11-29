import { PostHog } from "posthog-js/dist/module.no-external";
import { v7 as uuidv7 } from "uuid";

import { hasTechnicalAndInteractionConsent } from "../data-collection";
import { env } from "./env";

import type { AnalyticsProviderClientStrategy } from "@workspace/analytics";

const posthog = new PostHog();
/** Bumped by every reset: an identify that started earlier is dropped. */
let resets = 0;
/** The last cold reset's storage removal: a start waits for it. */
let pendingReset: Promise<void> = Promise.resolve();

/** Where PostHog keeps its identity (`persistence: "localStorage"`). */
const storedIdentityKey = () => `ph_${env.VITE_POSTHOG_KEY}_posthog`;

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

  // A sign-out during this read would leave a stale, account-linked id:
  // wait for any cold reset, and read again if one happened meanwhile.
  let distinctID: string;
  let seen: number;
  do {
    seen = resets;
    await pendingReset;
    distinctID = await getSharedDistinctId();
  } while (seen !== resets);
  if (posthog.__loaded) return;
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
    const started = resets;
    void (async () => {
      if (!(await hasTechnicalAndInteractionConsent())) {
        return;
      }
      await init();
      // Signed out while this was starting: don't store the account again.
      if (resets !== started) return;
      posthog.identify(userId, traits);
    })();
  },
  // Starting PostHog just to reset it would contact PostHog before the user
  // opted in. Before start, forget the stored identity directly instead, so an
  // earlier account's id can't come back on a later start (any panel).
  reset: () => {
    resets += 1;
    if (posthog.__loaded) {
      posthog.reset();
      return;
    }
    // Both ids that may be linked to the signed-out account: the SDK's stored
    // identity and the install id it would start from. The next start gets a
    // fresh one, as an SDK reset would.
    globalThis.localStorage?.removeItem(storedIdentityKey());
    // A failed removal must not block later starts in this panel.
    pendingReset = chrome.storage.local
      .remove("posthog_distinct_id")
      .catch((error: unknown) => console.warn("[analytics] reset", error));
  },
} satisfies Omit<AnalyticsProviderClientStrategy, "Provider">;
