import { PostHog } from "posthog-js/dist/module.no-external";
import { v7 as uuidv7 } from "uuid";

import {
  hasTechnicalAndInteractionConsent,
  onConsentChange,
} from "../data-collection";
import { env } from "./env";

import type { MonitoringProviderStrategy } from "@workspace/monitoring";

const posthog = new PostHog();
/** Usage stats are on: errors may be sent. Off, every event is dropped. */
let consented = false;
let watching = false;
/** The latest signed-in user id (null: signed out), kept before consent. */
let userId: string | null | undefined;
const applyIdentity = () => {
  if (userId === undefined) return;
  if (userId) {
    posthog.identify(userId);
  } else {
    posthog.reset();
  }
};
const watchConsent = () => {
  if (watching) return;
  watching = true;
  onConsentChange(() => {
    void (async () => {
      consented = await hasTechnicalAndInteractionConsent();
      if (!consented) return;
      // Opted in with the panel open: start now, not on the next reload,
      // with the user the panel already reported.
      await init();
      applyIdentity();
    })();
  });
};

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
  // Opted out while this waited: never start without consent.
  consented = await hasTechnicalAndInteractionConsent();
  if (!consented || posthog.__loaded) return;
  watchConsent();
  posthog.init(env.VITE_POSTHOG_KEY, {
    // Usage stats turned off after the start (or automatic error capture
    // after an opt-out): nothing more is sent.
    before_send: (event) => (consented ? event : null),
    bootstrap: {
      distinctID,
    },
    api_host: env.VITE_POSTHOG_HOST,
    autocapture: false,
    capture_pageleave: false,
    capture_pageview: false,
    disable_external_dependency_loading: true,
    error_tracking: {
      captureExtensionExceptions: true,
    },
    persistence: "localStorage",
  });
};

export const strategy = {
  captureException: (exception) => {
    void (async () => {
      if (!(await hasTechnicalAndInteractionConsent())) {
        return;
      }

      await init();
      posthog.captureException(exception);
    })();
  },
  identify: <T extends { id: string }>(user: T | null) => {
    userId = user?.id ?? null;
    void (async () => {
      if (!(await hasTechnicalAndInteractionConsent())) {
        return;
      }

      await init();
      applyIdentity();
    })();
  },
  initialize: () => {
    // Before the consent check: a later opt-in in this panel still starts it.
    watchConsent();
    void (async () => {
      if (!(await hasTechnicalAndInteractionConsent())) {
        return;
      }

      await init();
    })();
  },
} satisfies MonitoringProviderStrategy;
