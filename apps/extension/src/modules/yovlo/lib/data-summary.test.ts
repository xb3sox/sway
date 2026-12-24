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
    isOffline: false,
    isOn: false,
    pending: {},
    copies: {},
    dismissed: {},
    failed: false,
  };
  const A = { ...NONE, userId: "a" };

  it("this browser only: no copy known, sync off", () => {
    expect(cloudCopyState(NONE)).toEqual({ place: "device", notice: null });
    expect(cloudCopyState(A)).toEqual({ place: "device", notice: null });
  });

  it("synced: sync on and signed in", () => {
    const copies = { a: 1 };
    expect(cloudCopyState({ ...A, isOn: true, copies })).toEqual({
      place: "synced",
      notice: null,
    });
  });

  it("a waiting deletion is never hidden", () => {
    const pending = { a: 1 };
    expect(cloudCopyState({ ...A, pending }).place).toBe("deleting");
    expect(cloudCopyState({ ...A, pending, failed: true }).place).toBe(
      "deleteFailed",
    );
    expect(cloudCopyState({ ...NONE, pending }).place).toBe("deleteWaiting");
    expect(cloudCopyState({ ...A, userId: "b", pending }).place).toBe(
      "deleteWaiting",
    );
  });

  it("another account's waiting deletion shows next to this one's sync", () => {
    const pending = { a: 1 };
    expect(cloudCopyState({ ...A, userId: "b", isOn: true, pending })).toEqual({
      place: "synced",
      notice: "deleteWaiting",
    });
  });

  it("offline: it continues when back online, no sign-in asked", () => {
    const offline = { ...NONE, isOffline: true };
    expect(cloudCopyState({ ...offline, pending: { a: 1 } }).place).toBe(
      "deleteOffline",
    );
    expect(
      cloudCopyState({ ...offline, isOn: true, copies: { a: 1 } }).place,
    ).toBe("synced");
  });

  it("a copy that may be left behind is never called device only", () => {
    // Signed out with sync on.
    expect(cloudCopyState({ ...NONE, isOn: true }).place).toBe("copyKept");
    expect(cloudCopyState({ ...NONE, copies: { a: 1 } }).place).toBe(
      "copyKept",
    );
    expect(cloudCopyState({ ...A, userId: "b", copies: { a: 1 } }).place).toBe(
      "copyKept",
    );
  });

  it("dismissed: the notice goes, the overview still doesn't say device only", () => {
    const dismissed = { a: 5 };
    const input = { ...NONE, dismissed };
    expect(cloudCopyState({ ...input, pending: { a: 1 } })).toEqual({
      place: "deleteWaiting",
      notice: null,
    });
    expect(cloudCopyState({ ...input, copies: { a: 1 } })).toEqual({
      place: "copyKept",
      notice: null,
    });
    // Asked again later: it shows again.
    expect(cloudCopyState({ ...input, pending: { a: 6 } }).notice).toBe(
      "deleteWaiting",
    );
  });
});
