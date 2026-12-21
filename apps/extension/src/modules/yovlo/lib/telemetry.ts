import { useEffect } from "react";

import { hasUsageConsent, track } from "@workspace/analytics-extension";

import { useActivity, useTinderChanged } from "./hooks";
import { outboxOp } from "./outbox";
import { countSince, storage } from "./storage";

import type { Conversation, Mode, SentAs } from "./storage";

/**
 * YOVLO's analytics events (opt-in: the analytics package sends nothing
 * without the user's consent). Counts, modes and yes/no only: never names,
 * chat text or places. Metrics and queries: apps/extension/METRICS.md.
 */
export const YovloEvent = {
  ACTIVITY: "yovlo_activity",
  ONBOARDED: "yovlo_onboarded",
  /** Funnel: a first-run step shown (`step`: its fixed label). */
  ONBOARDING_STEP: "yovlo_onboarding_step",
  MODE_CHANGED: "yovlo_mode_changed",
  /** North star: a date the user confirmed. */
  DATE_CONFIRMED: "yovlo_date_confirmed",
  /** Guardrail: a panel Send Tinder showed, as YOVLO wrote it or edited (`as`). */
  DRAFT_SENT: "yovlo_draft_sent",
  /** Guardrail: "Not like me" on a draft. */
  NOT_LIKE_ME: "yovlo_not_like_me",
  /** Guardrail: Pause tapped (`paused`: on or off, `from`: where). */
  PAUSED: "yovlo_paused",
  /** Guardrail: the user left Autopilot. */
  AUTOPILOT_OFF: "yovlo_autopilot_off",
  /** Guardrail: the user reported a Tinder restriction. */
  RESTRICTION_REPORTED: "yovlo_restriction_reported",
  /** Guardrail: the DOM canary paused auto (`which`: the first failed selector). */
  SELECTOR_BROKEN: "yovlo_selector_broken",
  /** Tester survey answered (`score`: NPS 0-10, `reason`: a fixed label). */
  SURVEY_ANSWERED: "yovlo_survey_answered",
  /** Tester survey closed without an answer. */
  SURVEY_DISMISSED: "yovlo_survey_dismissed",
} as const;

export type YovloEvent = (typeof YovloEvent)[keyof typeof YovloEvent];

type EventData = Record<string, string | number | boolean>;

/** First-run steps, in order: also the only `step` labels an event may carry. */
export const ONBOARDING_STEPS = [
  "welcome",
  "disclosure",
  "connect",
  "mode",
] as const;

/** "What almost made you quit": fixed choices, never free text. */
export const QUIT_REASONS = [
  "setup",
  "trust",
  "drafts",
  "speed",
  "bugs",
  "price",
  "nothing",
  "other",
] as const;

export type QuitReason = (typeof QUIT_REASONS)[number];

/** The only text values an event may carry: fixed labels, never user content. */
const SAFE_TEXT = new Set([
  // activity kinds and triggers
  "like",
  "superLike",
  "pass",
  "sent",
  "followUp",
  "invite",
  "date",
  "panel",
  "auto",
  "user",
  // modes
  "copilot",
  "autopilot",
  "custom",
  // how a draft went out
  "asis",
  "edited",
  "own",
  // where Pause was tapped
  "header",
  "settings",
  "today",
  // which Tinder selector broke (DOM canary)
  "main",
  "composer",
  "thread",
  // first-run steps
  ...ONBOARDING_STEPS,
  // tester survey
  ...QUIT_REASONS,
]);

/** The only properties an event may carry, and the type each one has. */
const SAFE_KEYS: Record<string, "string" | "number" | "boolean"> = {
  kind: "string",
  via: "string",
  as: "string",
  mode: "string",
  from: "string",
  which: "string",
  step: "string",
  count: "number",
  /** Tester survey NPS, 0-10. */
  score: "number",
  reason: "string",
  /** When it happened (ms), for events reported later than they occurred. */
  at: "number",
  paused: "boolean",
};

/** Keeps known properties of the right type; text only as a fixed label. */
export const safeData = (data: EventData = {}): EventData =>
  Object.fromEntries(
    Object.entries(data).filter(
      ([key, value]) =>
        Object.hasOwn(SAFE_KEYS, key) &&
        typeof value === SAFE_KEYS[key] &&
        (typeof value !== "string" || SAFE_TEXT.has(value)),
    ),
  );

export const trackEvent = (event: YovloEvent, data?: EventData) =>
  track(event, safeData(data));

/**
 * How a panel Send relates to what YOVLO wrote: as written, edited, or the
 * user's own. `base` is the text YOVLO wrote when it isn't the stored draft
 * (an invitation from Plan a date, an option the user started from).
 */
export const sentAs = (
  draft: Conversation["draft"],
  text: string,
  base?: string,
): SentAs => {
  if (base) return text === base ? "asis" : "edited";
  if (!draft) return "own";
  const options = draft.options ?? [draft.text];
  return text === draft.text || options.includes(text) ? "asis" : "edited";
};

export type PauseSource = "header" | "settings" | "today";

/** Pause or resume everything, and record it (on/off and where only). */
export const setPaused = async (paused: boolean, from: PauseSource) => {
  // Through the background queue: a stale Resume from another panel can't
  // restore an older Pause time, and Pause is ordered with Send claims.
  // Pause is stamped at the tap: a Send tapped after Resume (even while
  // the queue is still busy) comes later, so it is never cancelled.
  const patch = paused ? { paused, pausedAt: Date.now() } : { paused };
  await outboxOp({ kind: "automation", patch });
  trackEvent(YovloEvent.PAUSED, { paused, from });
};

/** Confirm a date, and count it toward the north star (no name, no place). */
export const confirmDate = async (matchId: string) => {
  if (await storage.confirmDate(matchId)) trackEvent(YovloEvent.DATE_CONFIRMED);
};

/** Hands a Tinder restriction report to analytics; false when usage stats are off (nothing sent). */
export const reportRestriction = async () => {
  if (!(await hasUsageConsent())) return false;
  trackEvent(YovloEvent.RESTRICTION_REPORTED);
  return true;
};

/** Leaving Autopilot, by preset or by changing one action (Custom). */
export const trackModeChange = (from: Mode | "custom", to: Mode | "custom") => {
  if (from === "autopilot" && to !== "autopilot")
    trackEvent(YovloEvent.AUTOPILOT_OFF);
};

/**
 * Reports a DOM canary pause while the panel is open (analytics runs in the
 * panel only). Each panel open re-sends it: `at` (when auto paused) counts
 * one break once in queries.
 */
export const useSelectorBrokenTracking = () => {
  const changed = useTinderChanged();
  const which = changed?.which;
  const at = changed?.at;

  useEffect(() => {
    if (which && at) trackEvent(YovloEvent.SELECTOR_BROKEN, { which, at });
  }, [which, at]);
};

/**
 * Sends what happened since the last flush (the Tinder tab logs activity while
 * the panel is closed; analytics runs in the panel only).
 */
export const useActivityTracking = () => {
  const activity = useActivity();

  useEffect(() => {
    const newest = activity[0]?.at;
    if (!newest) return;

    // One flush at a time: each reads the cursor the previous one advanced,
    // so no entry is counted twice.
    const flush = async () => {
      // Usage stats off: skip this batch for good (it is never sent later).
      if (!(await hasUsageConsent())) {
        await storage.setTrackedAt(
          Math.max(newest, await storage.getTrackedAt()),
        );
        return;
      }
      // Read after consent: opting in saves the cutoff before the switch.
      const [tracked, optedIn] = await Promise.all([
        storage.getTrackedAt(),
        storage.getOptedInAt(),
      ]);
      // After the last flush and after opt-in: nothing older is ever sent.
      const since = Math.max(tracked, optedIn);
      if (newest <= since) return;
      await storage.setTrackedAt(newest);
      for (const row of countSince(activity, since)) {
        trackEvent(YovloEvent.ACTIVITY, row);
      }
      // Panel sends Tinder showed: as YOVLO wrote it, edited, or the user's own.
      // `at` keeps the week right when the panel opens later.
      for (const entry of activity)
        if (entry.at > since && entry.as)
          trackEvent(YovloEvent.DRAFT_SENT, { as: entry.as, at: entry.at });
    };
    // A failed flush is logged and the next one retries from the saved cursor.
    flushing = flushing
      .then(flush)
      .catch((error: unknown) =>
        console.warn("[yovlo] telemetry flush", error),
      );
  }, [activity]);
};

let flushing: Promise<void> = Promise.resolve();
