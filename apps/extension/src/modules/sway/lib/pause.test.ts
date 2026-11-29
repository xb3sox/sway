import { beforeEach, describe, expect, it } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { sendStatus } from "./auto-draft";
import { cancelQueued, storage } from "./storage";

const queued = { matchId: "m1", text: "hey", at: Date.now() };
const chat = { matchId: "m1", name: "Sam" };

describe("cancelQueued", () => {
  it("turns a queued Send into not sent", () => {
    expect(cancelQueued(queued)).toEqual({ ...queued, failed: true });
  });

  it("leaves a Send already being typed alone (it may land)", () => {
    const typing = { ...queued, tried: true };
    expect(cancelQueued(typing)).toBe(typing);
  });

  it("leaves nothing and an already failed Send unchanged", () => {
    const failed = { ...queued, failed: true };
    expect(cancelQueued(null)).toBeNull();
    expect(cancelQueued(failed)).toBe(failed);
  });
});

describe("Pause", () => {
  beforeEach(() => fakeBrowser.reset());

  it("fails a queued Send at once, and Resume within 60s brings nothing back", async () => {
    await storage.setOutbox({ ...queued, at: Date.now() });

    await storage.setAutomation({ paused: true });
    const paused = await storage.getOutbox();
    expect(paused?.failed).toBe(true);
    expect(sendStatus(paused, [], chat)).toBe("failed");

    await storage.setAutomation({ paused: false });
    expect((await storage.getOutbox())?.failed).toBe(true);
  });

  it("does not touch the outbox on Resume", async () => {
    await storage.setOutbox(queued);

    await storage.setAutomation({ paused: false });

    expect(await storage.getOutbox()).toEqual(queued);
  });
});
