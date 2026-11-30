import { PostHog } from "posthog-js/dist/module.no-external";
import { v7 as uuidv7 } from "uuid";

import { hasTechnicalAndInteractionConsent } from "../data-collection";
import { env } from "./env";

import type { AnalyticsProviderClientStrategy } from "@workspace/analytics";

const posthog = new PostHog();
/** Bumped by every reset: an identify that started earlier is dropped. */
let resets = 0;
/** This panel's SDK holds an account id (other panels keep their own). */
let identifiedHere = false;
/** The shared install id this panel's SDK started from. */
let startedWith: string | undefined;
/** The last cold reset's storage removal: a start waits for it. */
let pendingReset: Promise<void> = Promise.resolve();

/** Where PostHog keeps its identity (`persistence: "localStorage"`). */
const storedIdentityKey = () => `ph_${env.VITE_POSTHOG_KEY}_posthog`;
/** Set once an account id was sent to PostHog; cleared by the reset after. */
const IDENTIFIED = "posthog_identified";

/** An account is linked: our flag, or an identity the SDK stored earlier. */
const wasIdentified = async () => {
  const { [IDENTIFIED]: flag } = await chrome.storage.local.get(IDENTIFIED);
  if (flag === true) return true;
  return (
    globalThis.localStorage
      ?.getItem(storedIdentityKey())
      ?.includes('"$user_state":"identified"') ?? false
  );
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

/** One start per panel: every caller waits until its identity check ends. */
let starting: Promise<void> | undefined;

const init = async () => {
  // A failed start (storage error) may be retried by a later call.
  starting ??= start().catch((error: unknown) => {
    starting = undefined;
    throw error;
  });
  await starting;
  // A sign-out reset still running must finish before the next capture or
  // identify, or it would land under the signed-out account.
  await pendingReset;
};

const start = async () => {
  // Keep an older SDK's account link before init rewrites its stored state.
  if (
    globalThis.localStorage
      ?.getItem(storedIdentityKey())
      ?.includes('"$user_state":"identified"')
  )
    await chrome.storage.local.set({ [IDENTIFIED]: true });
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
  startedWith = distinctID;
  watchRotation();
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
  // Another panel may have signed out between the read and the start.
  const { posthog_distinct_id: now } = await chrome.storage.local.get(
    "posthog_distinct_id",
  );
  if (now !== distinctID) dropStartId();
};

/** This panel's SDK leaves the install id another panel rotated away. */
const dropStartId = () => {
  if (!posthog.__loaded || startedWith === undefined) return;
  // A signed-out account: identifies still on their way must not land.
  resets += 1;
  identifiedHere = false;
  startedWith = undefined;
  posthog.reset();
};

let watching = false;
/** Hear other panels' sign-outs: they rotate the shared install id. */
const watchRotation = () => {
  if (watching) return;
  watching = true;
  chrome.storage.onChanged.addListener((changes, area) => {
    const change = changes.posthog_distinct_id;
    if (area !== "local" || !change || startedWith === undefined) return;
    if (change.newValue !== startedWith) dropStartId();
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
      // Remember that an account was linked, so only a real sign-out resets.
      await chrome.storage.local.set({ [IDENTIFIED]: true });
      if (resets !== started) return;
      identifiedHere = true;
      posthog.identify(userId, traits);
    })();
  },
  // Starting PostHog just to reset it would contact PostHog before the user
  // opted in. Before start, forget the stored identity directly instead, so an
  // earlier account's id can't come back on a later start (any panel).
  // Every signed-out panel open calls this, so it only forgets ids after an
  // account was linked: an anonymous install keeps one id across panels.
  reset: () => {
    resets += 1;
    // A failed reset must not block later starts in this panel.
    const previous = pendingReset;
    pendingReset = (async () => {
      await previous;
      const linkedHere = identifiedHere;
      identifiedHere = false;
      // Another panel's sign-out already rotated the id this one started from.
      const { posthog_distinct_id: shared } = await chrome.storage.local.get(
        "posthog_distinct_id",
      );
      const rotated =
        posthog.__loaded && startedWith !== undefined && shared !== startedWith;
      if (posthog.__loaded && (linkedHere || rotated)) {
        posthog.reset();
        startedWith = undefined;
      }
      if (!(await wasIdentified())) return;
      if (posthog.__loaded) {
        if (!linkedHere && !rotated) posthog.reset();
        startedWith = undefined;
      } else {
        // The SDK's stored identity may hold the signed-out account.
        globalThis.localStorage?.removeItem(storedIdentityKey());
      }
      // Every sign-out rotates the shared install id too: identify linked it
      // to the account, so a later panel must not start from it.
      await chrome.storage.local.remove("posthog_distinct_id");
      await chrome.storage.local.remove(IDENTIFIED);
    })().catch((error: unknown) => console.warn("[analytics] reset", error));
  },
} satisfies Omit<AnalyticsProviderClientStrategy, "Provider">;
