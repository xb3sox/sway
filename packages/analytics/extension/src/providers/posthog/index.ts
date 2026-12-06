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
/** The last sign-out token this panel handled (see SIGNOUT). */
let knownSignout: string | undefined;
/** The last cold reset's storage removal: a start waits for it. */
let pendingReset: Promise<void> = Promise.resolve();

/** Where PostHog keeps its identity (`persistence: "localStorage"`). */
const storedIdentityKey = () => `ph_${env.VITE_POSTHOG_KEY}_posthog`;
/** Set once an account id was sent to PostHog; cleared by the reset after. */
const IDENTIFIED = "posthog_identified";
/**
 * A fresh token on every real sign-out, in any panel: the one signal other
 * panels act on (install ids also change when two panels create one at
 * once). Unique, so two sign-outs at once are still two signals.
 */
const SIGNOUT = "posthog_signout";

const readSignout = async () => {
  const { [SIGNOUT]: token } = await chrome.storage.local.get(SIGNOUT);
  return typeof token === "string" ? token : undefined;
};

/** Each sign-out token is handled once, by the listener or the start check. */
const handleSignout = (token: string | undefined) => {
  if (token === knownSignout) return;
  knownSignout = token;
  forgetAccount();
};

/** This panel's SDK forgets the account; pending identifies are dropped. */
const forgetAccount = () => {
  resets += 1;
  identifiedHere = false;
  if (posthog.__loaded) posthog.reset(true);
};

let watching = false;
/** Hear sign-outs in other panels, whenever they happen. */
const watchSignouts = () => {
  if (watching) return;
  watching = true;
  chrome.storage.onChanged.addListener((changes, area) => {
    const change = changes[SIGNOUT];
    if (area !== "local" || !change) return;
    handleSignout(
      typeof change.newValue === "string" ? change.newValue : undefined,
    );
  });
};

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
let starting: Promise<boolean> | undefined;

const init = async () => {
  // A failed start (storage error) may be retried by a later call.
  starting ??= start().catch((error: unknown) => {
    starting = undefined;
    throw error;
  });
  // Not started (consent withdrawn meanwhile): a later call may try again.
  if (!(await starting)) starting = undefined;
  // A sign-out reset still running must finish before the next capture or
  // identify, or it would land under the signed-out account.
  await pendingReset;
};

const start = async (): Promise<boolean> => {
  // Keep an older SDK's account link before init rewrites its stored state.
  if (
    globalThis.localStorage
      ?.getItem(storedIdentityKey())
      ?.includes('"$user_state":"identified"')
  )
    await chrome.storage.local.set({ [IDENTIFIED]: true });
  // A sign-out during this read would leave a stale, account-linked id:
  // wait for any cold reset, and read again if one happened meanwhile.
  watchSignouts();
  let distinctID: string;
  let seen: number;
  do {
    seen = resets;
    await pendingReset;
    knownSignout = await readSignout();
    distinctID = await getSharedDistinctId();
  } while (seen !== resets);
  if (posthog.__loaded) return true;
  // The opt-out may have come while this waited: never start without it.
  if (!(await hasTechnicalAndInteractionConsent())) return false;
  posthog.init(env.VITE_POSTHOG_KEY, {
    bootstrap: {
      distinctID,
    },
    api_host: env.VITE_POSTHOG_HOST,
    autocapture: false,
    capture_pageleave: false,
    capture_pageview: false,
    disable_external_dependency_loading: true,
    // No feature flags from this instance (flags have their own provider):
    // reset() then never calls PostHog, so a sign-out heard after opt-out
    // stays offline.
    advanced_disable_flags: true,
    persistence: "localStorage",
  });
  // Another panel may have signed out between the read and the start.
  handleSignout(await readSignout());
  return true;
};

export const strategy = {
  track: (name, params) => {
    watchSignouts();
    void (async () => {
      if (!(await hasTechnicalAndInteractionConsent())) {
        return;
      }

      await init();
      // Any sign-out begun by now finishes first: send under the new id.
      let generation: number;
      do {
        generation = resets;
        await pendingReset;
      } while (generation !== resets);
      // Consent may have been withdrawn while this waited.
      if (!(await hasTechnicalAndInteractionConsent())) return;
      if (generation !== resets) await pendingReset;
      posthog.capture(name, params);
    })();
  },
  identify: (userId, traits) => {
    // Listening before the snapshot: a sign-out elsewhere from here on drops it.
    watchSignouts();
    const started = resets;
    void (async () => {
      if (!(await hasTechnicalAndInteractionConsent())) {
        return;
      }
      await init();
      // Signed out while this was starting: don't store the account again.
      if (resets !== started) return;
      if (!(await hasTechnicalAndInteractionConsent())) return;
      if (resets !== started) return;
      // Remember that an account was linked, so only a real sign-out resets
      // (only when it really is: an opt-out above links nothing).
      await chrome.storage.local.set({ [IDENTIFIED]: true });
      // Opted out during the write: nothing is linked, so drop the marker.
      if (!(await hasTechnicalAndInteractionConsent())) {
        await chrome.storage.local.remove(IDENTIFIED);
        return;
      }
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
    watchSignouts();
    resets += 1;
    // A failed reset must not block later starts in this panel.
    const previous = pendingReset;
    pendingReset = (async () => {
      await previous;
      const linkedHere = identifiedHere;
      identifiedHere = false;
      // Not a sign-out: a signed-out panel opening with no account linked.
      if (!linkedHere && !(await wasIdentified())) return;
      if (posthog.__loaded) posthog.reset(true);
      // The SDK's stored identity may hold the signed-out account.
      else globalThis.localStorage?.removeItem(storedIdentityKey());
      // Every sign-out rotates the shared install id too: identify linked it
      // to the account, so a later panel must not start from it.
      // One write: a new install id and the sign-out signal land together, so
      // no panel can see one without the other. Seen first here, so this
      // panel doesn't reset twice.
      knownSignout = uuidv7();
      await chrome.storage.local.set({
        // This panel's fresh SDK id, so later panels start from the same one.
        posthog_distinct_id: posthog.__loaded
          ? posthog.get_distinct_id()
          : uuidv7(),
        [SIGNOUT]: knownSignout,
      });
      await chrome.storage.local.remove(IDENTIFIED);
    })().catch((error: unknown) => console.warn("[analytics] reset", error));
  },
} satisfies Omit<AnalyticsProviderClientStrategy, "Provider">;
