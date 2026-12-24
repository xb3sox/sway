import { describe, expect, it } from "vitest";

import { cloudCopyState, summarizeData } from "./data-summary";
import { EMPTY_TASTE } from "./taste";

import type { DataInput } from "./data-summary";
import type { Activity, Conversation, Profile } from "./storage";

const EMPTY: DataInput = {
  conversations: [],
  activity: [],
  profile: null,
  taste: EMPTY_TASTE,
  keyCount: 0,
  cloud: "device",
};

const rowOf = (input: DataInput, kind: string) =>
  summarizeData(input).find((row) => row.kind === kind);

describe("summarizeData", () => {
  it("lists every kind once, in a fixed order", () => {
    expect(summarizeData(EMPTY).map((row) => row.kind)).toEqual([
      "chats",
      "activity",
      "profile",
      "taste",
      "keys",
    ]);
  });

  it("reports nothing stored on a fresh install", () => {
    expect(summarizeData(EMPTY).every((row) => row.count === 0)).toBe(true);
    expect(summarizeData(EMPTY).every((row) => row.place === "device")).toBe(
      true,
    );
  });

  it("counts what is stored", () => {
    const input: DataInput = {
      ...EMPTY,
      conversations: [{}, {}, {}] as Conversation[],
      activity: [{}, {}] as Activity[],
      profile: { name: "Sam" } as Profile,
      taste: { ...EMPTY_TASTE, counts: { tall: { like: 1, pass: 0 } } },
      keyCount: 2,
    };
    expect(rowOf(input, "chats")?.count).toBe(3);
    expect(rowOf(input, "activity")?.count).toBe(2);
    expect(rowOf(input, "profile")?.count).toBe(1);
    expect(rowOf(input, "taste")?.count).toBe(1);
    expect(rowOf(input, "keys")?.count).toBe(2);
  });

  it("marks only activity as synced", () => {
    const synced = summarizeData({ ...EMPTY, cloud: "synced" });
    expect(synced.filter((row) => row.place !== "device")).toEqual([
      { kind: "activity", count: 0, place: "synced" },
    ]);
  });
});

describe("cloudCopyState", () => {
  const NONE = {
    userId: null,
    cloudSync: false,
    pending: {},
    copies: {},
    failed: false,
  };
  const A = { ...NONE, userId: "a" };

  it("this browser only: no copy known, sync off", () => {
    expect(cloudCopyState(NONE)).toBe("device");
    expect(cloudCopyState(A)).toBe("device");
  });

  it("synced: sync on and signed in", () => {
    expect(cloudCopyState({ ...A, cloudSync: true })).toBe("synced");
  });

  it("a waiting deletion is never hidden", () => {
    const pending = { a: 1 };
    expect(cloudCopyState({ ...A, pending })).toBe("deleting");
    expect(cloudCopyState({ ...A, pending, failed: true })).toBe(
      "deleteFailed",
    );
    expect(cloudCopyState({ ...NONE, pending })).toBe("deleteWaiting");
    expect(cloudCopyState({ ...NONE, userId: "b", pending })).toBe(
      "deleteWaiting",
    );
  });

  it("a copy that may be left behind is never called device only", () => {
    // Signed out with sync on.
    expect(cloudCopyState({ ...NONE, cloudSync: true })).toBe("copyKept");
    // Someone else turned sync off, or the device was wiped signed out.
    expect(cloudCopyState({ ...NONE, copies: { a: 1 } })).toBe("copyKept");
    expect(cloudCopyState({ ...NONE, userId: "b", copies: { a: 1 } })).toBe(
      "copyKept",
    );
  });
});
