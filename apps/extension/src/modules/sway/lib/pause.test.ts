import { beforeEach, describe, expect, it } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { autoTriedBefore, sendStatus } from "./auto-draft";
import { cancelQueued, storage } from "./storage";

const queued = { matchId: "m1", text: "hey", at: 1_000 };
const chat = { matchId: "m1", name: "Sam" };

describe("cancelQueued", () => {
  it("turns a Send queued before the last Pause into not sent", () => {
    expect(cancelQueued(queued, 1_000)).toEqual({ ...queued, failed: true });
    expect(cancelQueued(queued, 5_000)).toEqual({ ...queued, failed: true });
  });

  it("keeps a Send queued after the last Pause, or with no Pause yet", () => {
    expect(cancelQueued(queued, 500)).toBe(queued);
    expect(cancelQueued(queued, undefined)).toBe(queued);
  });

  it("leaves a Send already being typed alone (it may land)", () => {
    const typing = { ...queued, tried: true };
    expect(cancelQueued(typing, 5_000)).toBe(typing);
  });

  it("leaves nothing and an already failed Send unchanged", () => {
    const failed = { ...queued, failed: true };
    expect(cancelQueued(null, 5_000)).toBeNull();
    expect(cancelQueued(failed, 5_000)).toBe(failed);
  });
});

describe("Pause", () => {
  beforeEach(() => fakeBrowser.reset());

  it("fails a queued Send at once, and Resume within 60s brings nothing back", async () => {
    await storage.setOutbox({ ...queued, at: Date.now() - 1 });

    await storage.setAutomation({ paused: true });
    const paused = await storage.getOutbox();
    expect(paused?.failed).toBe(true);
    expect(sendStatus(paused, [], chat)).toBe("failed");

    await storage.setAutomation({ paused: false });
    expect((await storage.getOutbox())?.failed).toBe(true);
  });

  it("does not cancel a Send tapped after Resume", async () => {
    await storage.setAutomation({ paused: true });
    await storage.setAutomation({ paused: false });
    const fresh = { ...queued, at: Date.now() + 1 };

    await storage.setOutbox(fresh);

    expect(await storage.getOutbox()).toEqual(fresh);
  });

  it("does not touch a Send being typed when Pause lands", async () => {
    const typing = { ...queued, at: Date.now() - 1, tried: true };
    await storage.setOutbox(typing);

    await storage.setAutomation({ paused: true });

    expect(await storage.getOutbox()).toEqual(typing);
  });
});

describe("manual sends", () => {
  it("are never autopilot's, even after its own attempt is released", () => {
    expect(autoTriedBefore({ manual: ["hey"] }, "hey")).toBe(true);
    expect(autoTriedBefore({ autoTried: [], manual: ["hey"] }, "hey")).toBe(
      true,
    );
    expect(autoTriedBefore({ manual: ["hey"] }, "hi")).toBe(false);
  });
});
