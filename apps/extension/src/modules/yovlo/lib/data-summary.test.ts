import { describe, expect, it } from "vitest";

import { summarizeData } from "./data-summary";
import { EMPTY_TASTE } from "./taste";

import type { DataInput } from "./data-summary";
import type { Activity, Conversation, Profile } from "./storage";

const EMPTY: DataInput = {
  conversations: [],
  activity: [],
  profile: null,
  taste: EMPTY_TASTE,
  keyCount: 0,
  cloudSync: false,
  signedIn: false,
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

  it("marks only activity as synced, and only when sync is on and signed in", () => {
    const synced = summarizeData({ ...EMPTY, cloudSync: true, signedIn: true });
    expect(synced.filter((row) => row.place === "synced")).toEqual([
      { kind: "activity", count: 0, place: "synced" },
    ]);
  });

  it("keeps everything on the device when sync is on but nobody is signed in", () => {
    const rows = summarizeData({ ...EMPTY, cloudSync: true, signedIn: false });
    expect(rows.every((row) => row.place === "device")).toBe(true);
  });

  it("keeps everything on the device when signed in with sync off", () => {
    const rows = summarizeData({ ...EMPTY, cloudSync: false, signedIn: true });
    expect(rows.every((row) => row.place === "device")).toBe(true);
  });
});
