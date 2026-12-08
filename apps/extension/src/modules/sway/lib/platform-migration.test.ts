import { describe, expect, it } from "vitest";

import { withPlatform } from "./storage";

import type { Conversation } from "./storage";

const chat = (matchId: string, extra: Partial<Conversation> = {}) =>
  ({
    matchId,
    name: "A",
    messages: [],
    updatedAt: 1,
    ...extra,
  }) as Conversation;

describe("withPlatform migration", () => {
  it("keeps existing Tinder chats, now keyed by platform", () => {
    const legacy = [chat("m1", { draft: { text: "hi", at: 2 } })];
    const [migrated] = withPlatform(legacy);
    expect(migrated).toEqual({ ...legacy[0], platform: "tinder" });
  });

  it("returns the same array when nothing needs migrating", () => {
    const list = [chat("m1", { platform: "tinder" })];
    expect(withPlatform(list)).toBe(list);
    expect(withPlatform([])).toEqual([]);
  });

  it("only stamps chats that lack a platform", () => {
    const keep = chat("m1", { platform: "tinder" });
    const out = withPlatform([keep, chat("m2")]);
    expect(out[0]).toBe(keep);
    expect(out[1]?.platform).toBe("tinder");
  });
});
