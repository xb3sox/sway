import { beforeEach, describe, expect, it } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import {
  AUTO_HOLD_MS,
  autoTriedBefore,
  holdDropped,
  holdLeft,
  holdPhase,
} from "./auto-draft";
import { runOutboxOp } from "./outbox";
import { storage } from "./storage";

import type { Conversation } from "./storage";

const at = 100_000;
const hold = { matchId: "m1", text: "hey", at };

describe("holdPhase", () => {
  it("starts a cancel window before autopilot's first try", () => {
    expect(holdPhase(null, "m1", "hey", at)).toBe("start");
  });

  it("waits out the window, then lets it send", () => {
    expect(holdPhase(hold, "m1", "hey", at + 1)).toBe("wait");
    expect(holdPhase(hold, "m1", "hey", at + AUTO_HOLD_MS - 1)).toBe("wait");
    expect(holdPhase(hold, "m1", "hey", at + AUTO_HOLD_MS)).toBe("go");
  });

  it("starts over for another chat, another text, or a stale window", () => {
    expect(holdPhase(hold, "m2", "hey", at + AUTO_HOLD_MS)).toBe("start");
    expect(holdPhase(hold, "m1", "yo", at + AUTO_HOLD_MS)).toBe("start");
    // Ran out unseen (other chat, hidden tab): shown again before sending.
    expect(holdPhase(hold, "m1", "hey", at + AUTO_HOLD_MS + 2_000)).toBe("go");
    expect(holdPhase(hold, "m1", "hey", at + AUTO_HOLD_MS + 3_000)).toBe(
      "start",
    );
    expect(holdPhase(hold, "m1", "hey", at + 5 * 60_000)).toBe("start");
    // A clock that went back: never skips the window.
    expect(holdPhase(hold, "m1", "hey", at - 1)).toBe("start");
  });
});

describe("windows across tabs", () => {
  const theirs = { ...hold, tab: "one" };

  it("only the tab that opened the window sends it", () => {
    expect(holdPhase(theirs, "m1", "hey", at + AUTO_HOLD_MS, "one")).toBe("go");
    expect(holdPhase(theirs, "m1", "hey", at + AUTO_HOLD_MS, "two")).toBe(
      "wait",
    );
    // Its tab closed: once stale, another tab opens a fresh window.
    expect(holdPhase(theirs, "m1", "hey", at + 5 * 60_000, "two")).toBe(
      "start",
    );
    // A window from before owners: any tab, as before.
    expect(holdPhase(hold, "m1", "hey", at + AUTO_HOLD_MS, "two")).toBe("go");
  });

  it("another tab (hidden, or seeing the text claimed) never closes it", () => {
    expect(holdDropped(theirs, "m1", null, "two")).toBe(false);
    expect(holdDropped(theirs, "m1", null, "one")).toBe(true);
    expect(holdDropped(hold, "m1", null, "two")).toBe(true);
  });
});

describe("holdDropped", () => {
  it("closes this chat's window once autopilot stops wanting its text", () => {
    // Pause, a hidden tab or a setting: autopilot has no text here now.
    expect(holdDropped(hold, "m1", null)).toBe(true);
    expect(holdDropped(hold, "m1", "yo")).toBe(true);
    expect(holdDropped(hold, "m1", "hey")).toBe(false);
    // Another chat's window is that chat's business.
    expect(holdDropped(hold, "m2", null)).toBe(false);
    expect(holdDropped(null, "m1", null)).toBe(false);
  });
});

describe("holdLeft", () => {
  it("counts whole seconds down to the send", () => {
    expect(holdLeft(hold, at)).toBe(AUTO_HOLD_MS / 1000);
    expect(holdLeft(hold, at + 2500)).toBe(AUTO_HOLD_MS / 1000 - 2);
    expect(holdLeft(hold, at + AUTO_HOLD_MS)).toBe(0);
  });

  it("is null with no live window", () => {
    expect(holdLeft(null, at)).toBeNull();
    expect(holdLeft(hold, at + 5 * 60_000)).toBeNull();
  });
});

describe("cancel (keep op)", () => {
  beforeEach(() => fakeBrowser.reset());

  it("keeps the text as the user's draft and closes the window", async () => {
    const sam: Conversation = {
      matchId: "m1",
      name: "Sam",
      messages: [],
      updatedAt: 0,
      draft: { text: "hey", at: 0 },
    };
    await storage.updateConversations(() => [sam]);
    await storage.setAutoHold(hold);

    expect(await runOutboxOp({ kind: "keep", ref: hold })).toBe(true);

    expect(await storage.getAutoHold()).toBeNull();
    const [kept] = await storage.getConversations();
    expect(kept?.draft?.text).toBe("hey");
    // Autopilot never sends it on its own now; the user still can.
    expect(kept && autoTriedBefore(kept, "hey")).toBe(true);
  });

  it("pausing closes the window", async () => {
    await storage.setAutoHold(hold);
    await runOutboxOp({ kind: "automation", patch: { paused: true } });
    expect(await storage.getAutoHold()).toBeNull();
  });

  it("leaves a newer window alone", async () => {
    const newer = { ...hold, text: "yo", at: at + 1 };
    await storage.setAutoHold(newer);
    await runOutboxOp({ kind: "keep", ref: hold });
    expect(await storage.getAutoHold()).toEqual(newer);
    // The cancelled text is still kept.
    expect((await storage.getManualSends()).m1).toEqual(["hey"]);
  });
});
