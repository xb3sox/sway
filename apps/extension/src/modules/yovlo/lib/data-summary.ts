import type { Activity, Conversation, Profile } from "./storage";
import type { Taste } from "./taste";

/** The kinds of data shown in Settings → Privacy & data, in display order. */
export const DATA_KINDS = [
  "chats",
  "activity",
  "profile",
  "taste",
  "keys",
] as const;

export type DataKind = (typeof DATA_KINDS)[number];

/** `synced`: a copy also goes to the signed-in account (see `toSnapshot`). */
export type DataPlace = "device" | "synced";

export interface DataRow {
  kind: DataKind;
  count: number;
  place: DataPlace;
}

export interface DataInput {
  conversations: Conversation[];
  activity: Activity[];
  profile: Profile | null;
  taste: Taste;
  /** How many AI provider keys are saved. Never the keys themselves. */
  keyCount: number;
  cloudSync: boolean;
  signedIn: boolean;
}

/** Counts only: no names, no message text, no key values. */
export const summarizeData = (input: DataInput): DataRow[] => {
  const counts: Record<DataKind, number> = {
    chats: input.conversations.length,
    activity: input.activity.length,
    profile: input.profile ? 1 : 0,
    taste: Object.keys(input.taste.counts).length,
    keys: input.keyCount,
  };
  // Sync uploads activity (kind and time only); everything else stays local.
  const syncing = input.cloudSync && input.signedIn;

  return DATA_KINDS.map((kind) => ({
    kind,
    count: counts[kind],
    place: kind === "activity" && syncing ? "synced" : "device",
  }));
};
