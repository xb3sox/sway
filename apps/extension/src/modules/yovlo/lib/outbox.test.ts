import { beforeEach, describe, expect, it } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import {
  applyOutbox,
  canAutoClaim,
  holdsAutoClaim,
  runOutboxOp,
} from "./outbox";
import { storage } from "./storage";

import type { Conversation } from "./storage";

const now = 10_000;
const a = { matchId: "m1", text: "hey", at: now };
const b = { matchId: "m1", text: "hey again", at: now + 5 };
const sam: Conversation = {
  matchId: "m1",
  name: "Sam",
  messages: [],
  updatedAt: 0,
};

describe("applyOutbox", () => {
  it("queues into an empty slot, or over the same chat's Send", () => {
    expect(applyOutbox(null, { kind: "enqueue", entry: a, now })).toEqual({
      next: a,
      ok: true,
    });
    expect(applyOutbox(a, { kind: "enqueue", entry: b, now })).toEqual({
      next: b,
      ok: true,
    });
  });

  it("refuses a second chat's Send while one is in flight", () => {
    const other = { matchId: "m2", text: "yo", at: now + 1 };
    expect(applyOutbox(a, { kind: "enqueue", entry: other, now })).toEqual({
      next: a,
      ok: false,
    });
    // Failed or stale: no longer in the way.
    expect(
      applyOutbox(
        { ...a, failed: true },
        { kind: "enqueue", entry: other, now },
      ).ok,
    ).toBe(true);
    expect(
      applyOutbox(a, { kind: "enqueue", entry: other, now: now + 60_000 }).ok,
    ).toBe(true);
  });

  it("never replaces a Send that is being typed", () => {
    expect(
      applyOutbox({ ...a, tried: true }, { kind: "enqueue", entry: b, now }).ok,
    ).toBe(false);
  });

  it("keeps uncertain delivery until the exact attempt is checked", () => {
    const pending = { ...a, tried: true, id: "first" };
    for (const entry of [a, b, { ...b, matchId: "m2" }]) {
      expect(
        applyOutbox(pending, { kind: "enqueue", entry, now: now + 660_000 }),
      ).toEqual({ next: pending, ok: false });
    }
    const checked = { kind: "replace", ref: pending, next: null } as const;
    expect(applyOutbox({ ...pending, id: "second" }, checked).ok).toBe(false);
    expect(applyOutbox(pending, checked)).toEqual({ next: null, ok: true });
  });

  it("claims only the named, queued Send, once", () => {
    expect(applyOutbox(a, { kind: "claim", ref: a })).toEqual({
      next: { ...a, tried: true },
      ok: true,
    });
    expect(
      applyOutbox({ ...a, tried: true }, { kind: "claim", ref: a }).ok,
    ).toBe(false);
    expect(
      applyOutbox({ ...a, failed: true }, { kind: "claim", ref: a }).ok,
    ).toBe(false);
    expect(applyOutbox(b, { kind: "claim", ref: a }).ok).toBe(false);
  });

  it("tells apart two Sends at the same millisecond by id", () => {
    const one = { ...a, id: "one" };
    const two = { ...a, text: "other", id: "two" };
    expect(applyOutbox(two, { kind: "claim", ref: one }).ok).toBe(false);
    expect(applyOutbox(one, { kind: "claim", ref: one }).ok).toBe(true);
  });

  it("replaces only the named Send", () => {
    expect(applyOutbox(b, { kind: "replace", ref: a, next: null })).toEqual({
      next: b,
      ok: false,
    });
    expect(applyOutbox(a, { kind: "replace", ref: a, next: null })).toEqual({
      next: null,
      ok: true,
    });
  });
});

describe("Autopilot claims", () => {
  const claim = { matchId: "m1", text: "hey", tab: "one" };
  const held = new Map([[JSON.stringify(["m1", "hey"]), "one"]]);

  it("takes a free, untried, not-the-user's text", () => {
    expect(canAutoClaim(sam, null, new Map(), claim)).toBe(true);
    expect(canAutoClaim(undefined, null, new Map(), claim)).toBe(false);
    expect(canAutoClaim(sam, null, held, { ...claim, tab: "two" })).toBe(false);
    expect(canAutoClaim({ autoTried: ["hey"] }, null, new Map(), claim)).toBe(
      false,
    );
    expect(canAutoClaim({ manual: ["hey"] }, null, new Map(), claim)).toBe(
      false,
    );
    expect(canAutoClaim(sam, a, new Map(), claim)).toBe(false);
  });

  it("blocks a different automatic reply in the unresolved chat", () => {
    const pending = { ...a, tried: true, text: "different" };
    expect(canAutoClaim(sam, pending, new Map(), claim)).toBe(false);
    expect(
      canAutoClaim(sam, { ...pending, failed: true }, new Map(), claim),
    ).toBe(true);
  });

  it("only the holder holds it", () => {
    expect(holdsAutoClaim(held, claim)).toBe(true);
    expect(holdsAutoClaim(held, { ...claim, tab: "two" })).toBe(false);
    expect(holdsAutoClaim(new Map(), claim)).toBe(false);
  });
});

describe("the one outbox writer", () => {
  beforeEach(() => fakeBrowser.reset());

  it("blocks a scheduling conflict that appears between queue and delivery", async () => {
    const when = new Date(Date.now() + 3600000).toISOString();
    const entry = { ...a, at: Date.now(), plan: { when, place: "Cafe" } };
    await storage.upsertConversation("m1", () => sam);
    expect(await runOutboxOp({ kind: "enqueue", entry, now: entry.at })).toBe(
      true,
    );
    await storage.upsertConversation("m2", () => ({
      ...sam,
      matchId: "m2",
      date: { stage: "confirmed", at: now, when },
    }));
    expect(await runOutboxOp({ kind: "claim", ref: entry })).toBe(false);
    expect(await storage.getOutbox()).toMatchObject({
      failed: true,
      tried: false,
    });
    expect(await runOutboxOp({ kind: "enqueue", entry, now: entry.at })).toBe(
      false,
    );
  });

  it("never lets a stale claim replace a newer Send", async () => {
    await runOutboxOp({ kind: "enqueue", entry: a, now });
    // Pause, Resume and a new Send land before the tab's claim for `a`.
    await storage.setAutomation({ paused: true });
    await storage.setAutomation({ paused: false });
    const newer = { ...b, at: Date.now() + 1 };
    await runOutboxOp({ kind: "enqueue", entry: newer, now: newer.at });

    expect(await runOutboxOp({ kind: "claim", ref: a })).toBe(false);
    expect(
      await runOutboxOp({
        kind: "replace",
        ref: a,
        next: { ...a, tried: true, failed: true },
      }),
    ).toBe(false);
    expect(await storage.getOutbox()).toEqual(newer);
  });

  it("runs ops in order, even when sent at once", async () => {
    const first = { ...a, at: Date.now() + 1 };
    const second = { ...b, at: Date.now() + 2 };
    await runOutboxOp({ kind: "enqueue", entry: first, now: first.at });
    // The claim for `first` and a newer Send race: they run in order, so the
    // Send sees the claim and waits (it never replaces a Send being typed).
    const [claimed, queued] = await Promise.all([
      runOutboxOp({ kind: "claim", ref: first }),
      runOutboxOp({ kind: "enqueue", entry: second, now: second.at }),
    ]);

    expect(claimed).toBe(true);
    expect(queued).toBe(false);
    expect(await storage.getOutbox()).toEqual({ ...first, tried: true });
  });

  it("keeps the user's Send text theirs, whatever conversation writes do", async () => {
    const sent = { ...a, at: Date.now() };
    await storage.updateConversations(() => [sam]);
    await runOutboxOp({ kind: "enqueue", entry: sent, now: sent.at });
    // Another context rewrites the whole list from an older copy.
    await storage.updateConversations(() => [{ ...sam }]);

    const [c] = await storage.getConversations();
    expect(c?.manual).toEqual(["hey"]);
  });

  it("orders Pause, Resume and claims in one queue", async () => {
    const queued = { ...a, at: Date.now() - 1 };
    await runOutboxOp({ kind: "enqueue", entry: queued, now: queued.at });
    // Pause in one panel and Resume in another, at once, then the claim.
    const [, , claimed] = await Promise.all([
      runOutboxOp({ kind: "automation", patch: { paused: true } }),
      runOutboxOp({ kind: "automation", patch: { paused: false } }),
      runOutboxOp({ kind: "claim", ref: queued }),
    ]);

    const { paused, pausedAt } = await storage.getAutomation();
    expect(paused).toBe(false);
    expect(pausedAt).toBeGreaterThanOrEqual(queued.at);
    expect(claimed).toBe(false); // the Pause cancelled it, Resume or not
  });

  it("a Send tapped after Resume isn't cancelled by a Pause run late", async () => {
    const tapped = Date.now();
    // Pause and Resume tapped, then a Send; the queue runs them afterwards.
    await runOutboxOp({
      kind: "automation",
      patch: { paused: true, pausedAt: tapped - 2 },
    });
    await runOutboxOp({ kind: "automation", patch: { paused: false } });
    const sent = { ...a, at: tapped };
    await runOutboxOp({ kind: "enqueue", entry: sent, now: sent.at });

    expect(await runOutboxOp({ kind: "claim", ref: sent })).toBe(true);
  });

  it("Delete all waits for Sends before it, and none writes text back", async () => {
    const sent = { ...a, at: Date.now() };
    await Promise.all([
      runOutboxOp({ kind: "enqueue", entry: sent, now: sent.at }),
      runOutboxOp({ kind: "wipe" }),
    ]);

    expect(await storage.getOutbox()).toBeNull();
    expect(await storage.getManualSends()).toEqual({});
  });

  it("gives Autopilot's text to one tab only, even when two ask at once", async () => {
    await storage.updateConversations(() => [sam]);
    const one = { matchId: "m1", text: "hey", tab: "one" };
    const two = { ...one, tab: "two" };
    const results = await Promise.all([
      runOutboxOp({ kind: "autoClaim", claim: one }),
      runOutboxOp({ kind: "autoClaim", claim: two }),
    ]);

    expect(results).toEqual([true, false]);
    // Only the holder lets go.
    expect(
      await runOutboxOp({ kind: "autoRelease", claim: two, typed: false }),
    ).toBe(false);
    expect((await storage.getConversations())[0]?.autoTried).toEqual(["hey"]);
    expect(
      await runOutboxOp({ kind: "autoRelease", claim: one, typed: false }),
    ).toBe(true);
    expect((await storage.getConversations())[0]?.autoTried).toEqual([]);
    // Free again once untyped; once typed, never again.
    expect(await runOutboxOp({ kind: "autoClaim", claim: two })).toBe(true);
    await runOutboxOp({ kind: "autoRelease", claim: two, typed: true });
    expect(await runOutboxOp({ kind: "autoClaim", claim: one })).toBe(false);
    // Even if a tab's sync writes the list back without the mark.
    await storage.updateConversations(() => [sam]);
    expect(await runOutboxOp({ kind: "autoClaim", claim: one })).toBe(false);
    await runOutboxOp({ kind: "wipe" }); // frees the held claims
    await storage.updateConversations(() => [sam]);
    expect(await runOutboxOp({ kind: "autoClaim", claim: one })).toBe(true);
    await runOutboxOp({ kind: "wipe" });
  });

  it("a Pause before the claim cancels the queued Send", async () => {
    const queued = { ...a, at: Date.now() - 1 };
    await runOutboxOp({ kind: "enqueue", entry: queued, now: queued.at });
    await storage.setAutomation({ paused: true });

    expect(await runOutboxOp({ kind: "claim", ref: queued })).toBe(false);
  });
});

describe("survey close", () => {
  beforeEach(() => fakeBrowser.reset());

  it("lets one panel close the survey when several race (answer vs dismiss)", async () => {
    await storage.setSurvey({ firstUsedAt: 1 });
    const results = await Promise.all([
      runOutboxOp({ kind: "surveyClose", at: 5 }),
      runOutboxOp({ kind: "surveyClose", at: 6 }),
      runOutboxOp({ kind: "surveyClose", at: 7 }),
    ]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await storage.getSurvey()).toEqual({ firstUsedAt: 1, doneAt: 5 });
  });
});
