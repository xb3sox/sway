import { hasUsageConsent } from "@workspace/analytics-extension";

import { outboxOp } from "./outbox";
import { storage } from "./storage";
import { QUIT_REASONS, YovloEvent, trackEvent } from "./telemetry";

import type { SurveyState } from "./storage";
import type { QuitReason } from "./telemetry";

/** The tester survey shows after about a week of use. */
export const SURVEY_AFTER = 7 * 86_400_000;

/** Due once: a week after first use, not answered or dismissed, usage stats on. */
export const isSurveyDue = (
  state: SurveyState,
  now: number,
  hasConsent: boolean,
) =>
  hasConsent &&
  state.doneAt === undefined &&
  state.firstUsedAt !== undefined &&
  now - state.firstUsedAt >= SURVEY_AFTER;

/** Starts the week on the first panel use; later calls keep the first time. */
export const startSurveyClock = async (now = Date.now()) => {
  const state = await storage.getSurvey();
  if (state.firstUsedAt !== undefined) return state;
  const next = { ...state, firstUsedAt: now };
  await storage.setSurvey(next);
  return next;
};

/** Whether the panel shows the survey now (starts the clock on first use). */
export const checkSurvey = async (now = Date.now()) => {
  const state = await startSurveyClock(now);
  return isSurveyDue(state, now, await hasUsageConsent());
};

const isScore = (score: number) =>
  Number.isInteger(score) && score >= 0 && score <= 10;

const isReason = (reason: string): reason is QuitReason =>
  (QUIT_REASONS as readonly string[]).includes(reason);

/**
 * Closes the survey for good; false if it was already closed (a double tap
 * or another window). Through the background queue, shared by every panel,
 * so only the first answer or dismiss is ever recorded and sent.
 */
const close = (now: number) => outboxOp({ kind: "surveyClose", at: now });

/**
 * Sends the answer (a score and a fixed label, only with usage stats on) and
 * closes the survey for good. False for a score outside 0-10 (nothing saved).
 */
export const answerSurvey = async (
  score: number,
  reason?: string,
  now = Date.now(),
) => {
  if (!isScore(score)) return false;
  if ((await close(now)) && (await hasUsageConsent()))
    trackEvent(YovloEvent.SURVEY_ANSWERED, {
      score,
      ...(reason && isReason(reason) && { reason }),
    });
  return true;
};

/** "No thanks": the survey is shown once, so closing it ends it too. */
export const dismissSurvey = async (now = Date.now()) => {
  if ((await close(now)) && (await hasUsageConsent()))
    trackEvent(YovloEvent.SURVEY_DISMISSED);
};
