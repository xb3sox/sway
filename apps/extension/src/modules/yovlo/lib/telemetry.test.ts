import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { storage } from "./storage";
import {
  ONBOARDING_STEPS,
  YovloEvent,
  confirmDate,
  reportRestriction,
  safeData,
  sentAs,
  setPaused,
  trackEvent,
} from "./telemetry";

const { track } = vi.hoisted(() => ({
  track: vi.fn<(event: string, data?: Record<string, unknown>) => void>(),
}));
const { consent } = vi.hoisted(() => ({
  consent: vi.fn<() => Promise<boolean>>(),
}));
vi.mock("@workspace/analytics-extension", () => ({
  track,
  hasUsageConsent: consent,
}));
// The panel hooks (and their i18n JSX) are not needed here.
vi.mock("./hooks", () => ({
  useActivity: () => [],
  useTinderChanged: () => null,
}));
// Pause goes through the background's queue: run it in place.
vi.mock("./outbox", async (original) => {
  const actual = await original<typeof import("./outbox")>();
  return { ...actual, outboxOp: actual.runOutboxOp };
});

const NAME = "Sam";
const TEXT = "dinner at Luigi's on Friday?";
const PLACE = "Luigi's";

/** Everything an event carried, as one string to search. */
const sent = () => JSON.stringify(track.mock.calls);

describe("telemetry", () => {
  beforeEach(() => {
    fakeBrowser.reset();
    track.mockClear();
  });

  it("drops names, chat text and places, keeps numbers, yes/no and labels", () => {
    expect(
      safeData({
        name: NAME,
        text: TEXT,
        place: PLACE,
        count: 2,
        paused: true,
        mode: "copilot",
      }),
    ).toEqual({ count: 2, paused: true, mode: "copilot" });
  });

  it("keeps only known properties of the right type", () => {
    expect(
      safeData({
        [NAME]: 1,
        text: "like",
        mode: 3,
        paused: "yes",
        as: "asis",
        at: 5,
      }),
    ).toEqual({ as: "asis", at: 5 });
  });

  it("keeps the DOM canary's fixed selector label, drops anything else", () => {
    expect(safeData({ which: "composer", at: 5 })).toEqual({
      which: "composer",
      at: 5,
    });
    expect(safeData({ which: "div.msg span.text" })).toEqual({});
    expect(safeData({ which: NAME })).toEqual({});
    trackEvent(YovloEvent.SELECTOR_BROKEN, { which: "thread", text: TEXT });
    expect(track).toHaveBeenCalledWith("yovlo_selector_broken", {
      which: "thread",
    });
  });

  it("keeps fixed onboarding step labels, drops anything else", () => {
    for (const step of ONBOARDING_STEPS)
      expect(safeData({ step })).toEqual({ step });
    expect(safeData({ step: NAME })).toEqual({});
    expect(safeData({ step: 3 })).toEqual({});
    trackEvent(YovloEvent.ONBOARDING_STEP, { step: "mode", text: TEXT });
    expect(track).toHaveBeenCalledWith("yovlo_onboarding_step", {
      step: "mode",
    });
  });

  it("never sends a name, a chat or a place in any event", async () => {
    await storage.upsertConversation("m1", () => ({
      matchId: "m1",
      name: NAME,
      messages: [{ role: "them", content: TEXT }],
      updatedAt: 0,
      date: { stage: "proposed", at: 0, place: PLACE },
    }));

    await confirmDate("m1");
    await setPaused(true, "header");
    for (const event of Object.values(YovloEvent))
      trackEvent(event, { name: NAME, text: TEXT, place: PLACE, as: "edited" });

    expect(track).toHaveBeenCalledWith(YovloEvent.DATE_CONFIRMED, {});
    expect(track).toHaveBeenCalledWith(YovloEvent.PAUSED, {
      paused: true,
      from: "header",
    });
    for (const secret of [NAME, TEXT, PLACE])
      expect(sent()).not.toContain(secret);
  });

  it("keeps an existing confirmation until the new invitation lands", async () => {
    const old = {
      stage: "confirmed" as const,
      at: 1,
      when: "2031-05-09T16:00:00Z",
    };
    const thread = {
      matchId: "plan",
      name: NAME,
      messages: [],
      updatedAt: 0,
      date: old,
    };
    await storage.upsertConversation("plan", () => thread);
    const plan = { when: "2031-05-10T16:00:00Z", place: PLACE };
    await storage.setOutbox({ matchId: "plan", text: TEXT, at: 2, plan });
    const date = async () =>
      (await storage.getConversations()).find(
        (x) => x.matchId === thread.matchId,
      )?.date;
    expect(await date()).toEqual(old);
    await storage.markSent(thread, false, "panel", undefined, plan);
    expect(await date()).toMatchObject({ ...plan, stage: "proposed" });
  });

  it("counts a confirmed date once, however many taps", async () => {
    await storage.upsertConversation("m2", () => ({
      matchId: "m2",
      name: NAME,
      messages: [],
      updatedAt: 0,
      date: { stage: "proposed", at: 0 },
    }));

    await confirmDate("m2");
    await confirmDate("m2");

    expect(
      track.mock.calls.filter(([e]) => e === YovloEvent.DATE_CONFIRMED),
    ).toHaveLength(1);
  });

  it("counts a rescheduled date once, and a new one after it", async () => {
    await storage.setGoal({
      text: "",
      targetDates: 3,
      deadline: "",
      createdAt: 0,
    });
    const thread = {
      matchId: "m3",
      name: NAME,
      messages: [],
      updatedAt: 0,
      date: { stage: "proposed" as const, at: 0 },
    };
    await storage.upsertConversation("m3", () => thread);
    const plan = (when: string) =>
      storage.markSent(thread, false, "panel", undefined, {
        when,
        place: PLACE,
      });

    await confirmDate("m3"); // "Yes, day open"
    await plan("2031-05-10T16:00:00Z"); // sets the day
    await plan("2031-05-11T16:00:00Z"); // moves it
    await confirmDate("m3");
    expect((await storage.getGoal())?.datesDone).toBe(1);

    // That date has passed: the next one is new.
    await storage.updateConversation("m3", (c) => ({
      ...c,
      date: { stage: "confirmed", at: 0, when: "2020-01-01T16:00:00Z" },
    }));
    await plan("2031-06-01T16:00:00Z");
    await confirmDate("m3");
    expect((await storage.getGoal())?.datesDone).toBe(2);
    expect(
      track.mock.calls.filter(([e]) => e === YovloEvent.DATE_CONFIRMED),
    ).toHaveLength(2);
  });

  it("tells a draft sent as written from an edited one and the user's own", () => {
    const draft = { text: "hey", at: 0, options: ["hey", "hi there", "yo"] };
    expect(sentAs(draft, "hey")).toBe("asis");
    expect(sentAs(draft, "hi there")).toBe("asis");
    expect(sentAs(draft, "hey you")).toBe("edited");
    expect(sentAs(undefined, "hey")).toBe("own");
    // An invitation YOVLO wrote outside the stored draft (Plan a date).
    expect(sentAs(undefined, "coffee sat?", "coffee sat?")).toBe("asis");
    expect(sentAs(draft, "coffee sun?", "coffee sat?")).toBe("edited");
  });

  it("sends a restriction report only with usage stats on, and says so", async () => {
    consent.mockResolvedValueOnce(false);
    expect(await reportRestriction()).toBe(false);
    expect(track).not.toHaveBeenCalled();

    consent.mockResolvedValueOnce(true);
    expect(await reportRestriction()).toBe(true);
    expect(track).toHaveBeenCalledWith(YovloEvent.RESTRICTION_REPORTED, {});
  });
});
