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
  /** A copy waits to be deleted until the panel is online again. */
  | "deleteOffline"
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
  /** Nobody could say who is signed in. */
  isOffline: boolean;
  /** Sync is on: for this account, or for any while none is known. */
  isOn: boolean;
  pending: CloudMarks;
  copies: CloudMarks;
  dismissed: CloudMarks;
  /** The last try for this account failed. */
  failed: boolean;
}

export interface CloudCopyState {
  /** The truth for the overview: "device" only when no copy may exist. */
  place: DataPlace;
  /** What the account card tells next to that, until dismissed. */
  notice: DataPlace | null;
}

export const cloudCopyState = (input: CloudCopyInput): CloudCopyState => {
  const { userId, isOffline, isOn, pending, copies, dismissed } = input;
  if (userId !== null && pending[userId] !== undefined) {
    const own = input.failed ? "deleteFailed" : "deleting";
    return { place: own, notice: own };
  }

  const isSynced = isOn && (userId !== null || isOffline);
  const waiting = Object.entries(pending);
  const kept = Object.entries(copies).filter(
    ([id]) =>
      pending[id] === undefined &&
      // The synced account's own copy isn't left behind (offline: whose is
      // whose isn't known, so none is called that).
      !(isSynced && (isOffline || id === userId)),
  );
  const isShown = ([id, at]: [string, number]) => at > (dismissed[id] ?? -1);
  const wait = isOffline ? "deleteOffline" : "deleteWaiting";
  const notice = waiting.some(isShown)
    ? wait
    : kept.some(isShown)
      ? "copyKept"
      : null;

  if (isSynced) return { place: "synced", notice };
  if (waiting.length > 0) return { place: wait, notice };
  if (isOn || kept.length > 0) return { place: "copyKept", notice };
  return { place: "device", notice };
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
