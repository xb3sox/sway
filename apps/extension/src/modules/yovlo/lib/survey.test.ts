import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { storage } from "./storage";
import {
  SURVEY_AFTER,
  answerSurvey,
  checkSurvey,
  dismissSurvey,
  isSurveyDue,
} from "./survey";
import { YovloEvent } from "./telemetry";

const { track, consent } = vi.hoisted(() => ({
  track: vi.fn<(event: string, data?: Record<string, unknown>) => void>(),
  consent: vi.fn<() => Promise<boolean>>(),
}));
vi.mock("@workspace/analytics-extension", () => ({
  track,
  hasUsageConsent: consent,
}));
// Closing goes through the background's queue: run it in place.
vi.mock("./outbox", async (original) => {
  const actual = await original<typeof import("./outbox")>();
  return { ...actual, outboxOp: actual.runOutboxOp };
});
// The panel hooks (and their i18n JSX) are not needed here.
vi.mock("./hooks", () => ({
  useActivity: () => [],
  useTinderChanged: () => null,
}));

const T0 = 1_700_000_000_000;
const WEEK = T0 + SURVEY_AFTER;

describe("tester survey", () => {
  beforeEach(() => {
    fakeBrowser.reset();
    vi.resetAllMocks();
    consent.mockResolvedValue(true);
  });

  it("is due a week after first use, until answered, with usage stats on", () => {
    expect(isSurveyDue({}, WEEK, true)).toBe(false);
    expect(isSurveyDue({ firstUsedAt: T0 }, WEEK - 1, true)).toBe(false);
    expect(isSurveyDue({ firstUsedAt: T0 }, WEEK, true)).toBe(true);
    expect(isSurveyDue({ firstUsedAt: T0 }, WEEK, false)).toBe(false);
    expect(isSurveyDue({ firstUsedAt: T0, doneAt: WEEK }, WEEK, true)).toBe(
      false,
    );
  });

  it("starts the clock on first use and shows after 7 days", async () => {
    expect(await checkSurvey(T0)).toBe(false);
    expect(await checkSurvey(T0 + SURVEY_AFTER / 2)).toBe(false);
    expect((await storage.getSurvey()).firstUsedAt).toBe(T0);
    expect(await checkSurvey(WEEK)).toBe(true);
  });

  it("never shows without usage stats", async () => {
    consent.mockResolvedValue(false);
    await checkSurvey(T0);
    expect(await checkSurvey(WEEK * 2)).toBe(false);
  });

  it("sends the score and a fixed reason, then never shows again", async () => {
    await checkSurvey(T0);
    expect(await answerSurvey(9, "setup", WEEK)).toBe(true);
    expect(track).toHaveBeenCalledWith(YovloEvent.SURVEY_ANSWERED, {
      score: 9,
      reason: "setup",
    });
    expect(await checkSurvey(WEEK + SURVEY_AFTER)).toBe(false);
  });

  it("drops a reason outside the fixed list and rejects a bad score", async () => {
    await answerSurvey(3, "my match Sam at Luigi's");
    expect(track).toHaveBeenCalledWith(YovloEvent.SURVEY_ANSWERED, {
      score: 3,
    });
    track.mockClear();
    expect(await answerSurvey(11)).toBe(false);
    expect(await answerSurvey(4.5)).toBe(false);
    expect(track).not.toHaveBeenCalled();
  });

  it("an answer without usage stats sends nothing but still closes it", async () => {
    consent.mockResolvedValue(false);
    await checkSurvey(T0);
    await answerSurvey(7, "bugs", WEEK);
    expect(track).not.toHaveBeenCalled();
    expect((await storage.getSurvey()).doneAt).toBe(WEEK);
  });

  it("a second answer or dismiss (double tap, second panel) sends nothing", async () => {
    await checkSurvey(T0);
    await answerSurvey(8, "speed", WEEK);
    await answerSurvey(8, "speed", WEEK + 1);
    await dismissSurvey(WEEK + 2);
    expect(track).toHaveBeenCalledTimes(1);
    expect((await storage.getSurvey()).doneAt).toBe(WEEK);
  });

  it("dismissing ends it for good", async () => {
    await checkSurvey(T0);
    await dismissSurvey(WEEK);
    expect(track).toHaveBeenCalledWith(YovloEvent.SURVEY_DISMISSED, {});
    expect(await checkSurvey(WEEK + 1)).toBe(false);
  });
});
