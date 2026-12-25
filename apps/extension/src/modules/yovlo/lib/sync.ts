import { useEffect } from "react";
import { storage as browserStorage } from "wxt/utils/storage";

import { handle } from "@workspace/api/utils";
import { logger } from "@workspace/shared/logger";

import { api } from "~/lib/api";
import { authClient } from "~/lib/auth";

import { useSignedIn } from "./account";
import {
  CLOUD_MARKS,
  UNKNOWN_ACCOUNT,
  addMark,
  dropMark,
  readMarks,
} from "./cloud-marks";
import { cloudCopyState } from "./data-summary";
import {
  useActivity,
  useCloudMarks,
  useConversations,
  useGoal,
  useSettings,
} from "./hooks";
import { outboxOp } from "./outbox";
import { KEYS, storage, toSnapshot } from "./storage";
import { syncStatus, useSyncFailed } from "./sync-status";

import type { Settings } from "./storage";

/** Says whose copy a request is about; the body stays exactly `toSnapshot`. */
const meantFor = (userId: string) => ({ "X-Yovlo-Account": userId });

/** Wait for changes to settle before uploading. */
const DEBOUNCE = 5_000;
/** How often a waiting deletion is tried again while YOVLO is open. */
const RETRY_EVERY = 60_000;
/** A request without an answer by then is given up, so the next can run. */
const GIVE_UP = 20_000;

/**
 * Uploads and deletes run one after another, in every open panel together:
 * an upload in flight lands before the delete, never after it.
 */
const inOrder = <T>(run: (signal: AbortSignal) => Promise<T>) =>
  navigator.locks.request("yovlo:cloudCopy", () =>
    run(AbortSignal.timeout(GIVE_UP)),
  );

/**
 * Is `userId` the account the server sees right now? The panel's own session
 * can be a moment old when someone signed in to another account in a tab.
 */
const isSignedIn = async (userId: string, signal: AbortSignal) =>
  (await authClient.getSession({ fetchOptions: { signal } }))?.user.id ===
  userId;

/** Sync belongs to the account that turned it on (older versions: any). */
const isSyncOn = (
  { cloudSync, cloudSyncFor }: Pick<Settings, "cloudSync" | "cloudSyncFor">,
  userId: string,
) => cloudSync && (cloudSyncFor === undefined || cloudSyncFor === userId);

/**
 * Sync on, but no copy remembered: an older version synced here. Remembers
 * the last account it knew, or that there may be a copy in an unknown one.
 */
const rememberOlderCopy = async (userId: string | null) => {
  // First: `useAccount` writes over it once it knows who is signed in.
  const last = await browserStorage.getItem<string>(`local:${KEYS.cloudAiFor}`);
  const [copies, { cloudSync }] = await Promise.all([
    readMarks(CLOUD_MARKS.copies),
    storage.getSettings(),
  ]);
  if (cloudSync && Object.keys(copies).length === 0)
    await addMark(CLOUD_MARKS.copies, last ?? userId ?? UNKNOWN_ACCOUNT);
};

/**
 * Deletes the cloud copy of `userId` if that was asked for and still stands.
 * True when nothing is left to delete; otherwise the request stays.
 */
const deletePending = (userId: string) =>
  inOrder(async (signal) => {
    const at = (await readMarks(CLOUD_MARKS.pending))[userId];
    if (at === undefined) return true;
    try {
      if (!(await isSignedIn(userId, signal)))
        throw new Error("not this account");
      // The server checks the account too, and refuses any other.
      await handle(api.yovlo.sync.$delete)(
        {},
        { headers: meantFor(userId), init: { signal } },
      );
    } catch (error) {
      syncStatus.fail(userId);
      logger.warn("[yovlo] sync delete failed", error);
      return false;
    }
    syncStatus.ok();
    // An upload that never got an answer may land after this delete: keep the
    // request, so the next round deletes once more.
    const sent = (await readMarks(CLOUD_MARKS.unanswered))[userId];
    if (sent !== undefined && Date.now() - sent < RETRY_EVERY) return false;
    await dropMark(CLOUD_MARKS.unanswered, userId);
    await dropMark(CLOUD_MARKS.copies, userId);
    await dropMark(CLOUD_MARKS.dismissed, userId);
    await dropMark(CLOUD_MARKS.pending, userId, at);
    return true;
  });

/**
 * Settings → Sync. Off: the request to delete the copy is saved first, so a
 * closed panel can't lose it; `useCloudDelete` carries it out. On again: this
 * account's request is dropped, so the fresh copy stays.
 */
export const setCloudSync = async (userId: string, cloudSync: boolean) => {
  await rememberOlderCopy(userId);
  await addMark(CLOUD_MARKS.copies, userId);
  if (cloudSync) await dropMark(CLOUD_MARKS.pending, userId);
  else await addMark(CLOUD_MARKS.pending, userId);
  syncStatus.ok();
  await storage.setSettings({
    cloudSync,
    ...(cloudSync && { cloudSyncFor: userId }),
  });
};

/** What Delete all data left in the cloud. */
export type CloudLeft =
  | "done"
  /** Copies wait until their account is online here. */
  | "waiting"
  /** There may be one in another account, or in one YOVLO doesn't know. */
  | "unknown";

/**
 * Settings → Delete all data: first saves the request to delete the cloud
 * copy; then wipes the device; then deletes this account's copy.
 * `useCloudDelete` does the rest. Signed in, that is this account's copy and
 * never another one's; signed out, every copy this device knows of.
 */
export const deleteAllData = async (
  userId: string | null,
): Promise<CloudLeft> => {
  await rememberOlderCopy(userId);
  if (userId) await addMark(CLOUD_MARKS.copies, userId);
  const asked = await readMarks(CLOUD_MARKS.pending);
  const own = userId
    ? [userId]
    : Object.keys(await readMarks(CLOUD_MARKS.copies));
  for (const id of own)
    if (id !== UNKNOWN_ACCOUNT && asked[id] === undefined)
      await addMark(CLOUD_MARKS.pending, id);
  await storage.setSettings({ cloudSync: false });
  await outboxOp({ kind: "wipe" });
  if (userId) await deletePending(userId);
  if (Object.keys(await readMarks(CLOUD_MARKS.pending)).length > 0)
    return "waiting";
  const left = Object.keys(await readMarks(CLOUD_MARKS.copies));
  return left.length > 0 ? "unknown" : "done";
};

/** Hides the notice about other accounts' copies; the requests stay. */
export const dismissCloudNotice = async () => {
  const [pending, copies] = await Promise.all([
    readMarks(CLOUD_MARKS.pending),
    readMarks(CLOUD_MARKS.copies),
  ]);
  for (const id of Object.keys({ ...pending, ...copies }))
    await addMark(CLOUD_MARKS.dismissed, id);
};

/**
 * Deletes the signed-in account's cloud copy when that is waiting: at once,
 * then every minute, when back online and on Retry, until it worked.
 */
export const useCloudDelete = () => {
  const userId = useSignedIn().user?.id ?? null;
  const pending = useCloudMarks(CLOUD_MARKS.pending);
  const at = userId === null ? undefined : pending[userId];

  useEffect(() => {
    void rememberOlderCopy(null).catch((error: unknown) =>
      logger.warn("[yovlo] sync check failed", error),
    );
  }, []);

  useEffect(() => {
    if (userId === null || at === undefined) return;
    let isBusy = false;
    const attempt = async () => {
      if (isBusy) return;
      isBusy = true;
      await deletePending(userId).finally(() => (isBusy = false));
    };
    const run = () =>
      void attempt().catch((error: unknown) =>
        logger.warn("[yovlo] sync delete failed", error),
      );
    run();
    const timer = setInterval(run, RETRY_EVERY);
    window.addEventListener("online", run);
    const stopRetry = syncStatus.onRetry(() => {
      syncStatus.ok();
      run();
    });
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", run);
      stopRetry();
    };
  }, [userId, at]);
};

/** Where the synced data is right now, for whoever is signed in. */
export const useCloudCopy = () => {
  const { user, isOffline } = useSignedIn();
  const userId = user?.id ?? null;
  const settings = useSettings();
  const isOn =
    userId === null ? settings.cloudSync : isSyncOn(settings, userId);
  const pending = useCloudMarks(CLOUD_MARKS.pending);
  const copies = useCloudMarks(CLOUD_MARKS.copies);
  const dismissed = useCloudMarks(CLOUD_MARKS.dismissed);
  const failed = useSyncFailed(userId);
  const marks = { pending, copies, dismissed };
  return {
    ...cloudCopyState({ userId, isOffline, isOn, failed, ...marks }),
    isOn: isOn && userId !== null,
    failed,
  };
};

/**
 * Opt-in cloud sync, run by the panel: uploads the dashboard snapshot after
 * changes; turning sync off deletes the cloud copy.
 */
export const useCloudSync = () => {
  useCloudDelete();
  const { user } = useSignedIn();
  const settings = useSettings();
  const pending = useCloudMarks(CLOUD_MARKS.pending);
  const goal = useGoal();
  const conversations = useConversations();
  const activity = useActivity();

  const userId = user?.id ?? null;
  const enabled =
    userId !== null &&
    isSyncOn(settings, userId) &&
    pending[userId] === undefined;

  useEffect(() => {
    if (!enabled) return;
    const send = async (signal: AbortSignal) => {
      // Decided when its turn comes: sync may be off by now, in any panel.
      const saved = await storage.getSettings();
      const waiting = await readMarks(CLOUD_MARKS.pending);
      if (!isSyncOn(saved, userId) || waiting[userId] !== undefined) return;
      if (!(await isSignedIn(userId, signal))) return;
      // Before sending: from here on a copy may exist, even if this fails.
      await addMark(CLOUD_MARKS.copies, userId);
      await addMark(CLOUD_MARKS.unanswered, userId);
      const response = await api.yovlo.sync.$put(
        { json: toSnapshot(goal, conversations, activity) },
        { headers: meantFor(userId), init: { signal } },
      );
      await dropMark(CLOUD_MARKS.unanswered, userId);
      await handle(async () => response)();
      syncStatus.ok();
    };
    const upload = () =>
      void inOrder(send).catch((error: unknown) => {
        syncStatus.fail(userId);
        logger.warn("[yovlo] sync failed", error);
      });
    const timer = setTimeout(upload, DEBOUNCE);
    const stopRetry = syncStatus.onRetry(upload);
    return () => {
      clearTimeout(timer);
      stopRetry();
    };
  }, [enabled, userId, goal, conversations, activity]);
};
