import type { CloudMarks } from "./cloud-marks";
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

/** Where the synced data (see `toSnapshot`) is. Only `device`: no copy known. */
export type DataPlace =
  | "device"
  /** A copy also goes to the signed-in account. */
  | "synced"
  /** The signed-in account's copy is being deleted. */
  | "deleting"
  /** The last try failed; YOVLO tries again. */
  | "deleteFailed"
  /** A copy waits to be deleted until its account signs in. */
  | "deleteWaiting"
  /** A copy may still be in an account, and nobody asked to delete it. */
  | "copyKept";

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
  /** Where the synced data is (`cloudCopyState`). */
  cloud: DataPlace;
}

interface CloudCopyInput {
  /** The signed-in account, if any. */
  userId: string | null;
  cloudSync: boolean;
  pending: CloudMarks;
  copies: CloudMarks;
  /** The last try for this account failed. */
  failed: boolean;
}

/** The truth about the cloud copy: "device" only when none may exist. */
export const cloudCopyState = (input: CloudCopyInput): DataPlace => {
  const { userId, cloudSync, pending, copies, failed } = input;
  if (userId !== null && pending[userId] !== undefined)
    return failed ? "deleteFailed" : "deleting";
  if (userId !== null && cloudSync) return "synced";
  if (Object.keys(pending).length > 0) return "deleteWaiting";
  // Sync on but signed out: the copy stays in the account that turned it on.
  if (cloudSync || Object.keys(copies).length > 0) return "copyKept";
  return "device";
};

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
  return DATA_KINDS.map((kind) => ({
    kind,
    count: counts[kind],
    place: kind === "activity" ? input.cloud : "device",
  }));
};
