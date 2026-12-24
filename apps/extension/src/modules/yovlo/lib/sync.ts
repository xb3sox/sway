import { useEffect } from "react";

import { handle } from "@workspace/api/utils";
import { logger } from "@workspace/shared/logger";

import { api } from "~/lib/api";
import { authClient } from "~/lib/auth";

import { useAccount } from "./account";
import { CLOUD_MARKS, addMark, dropMark, readMarks } from "./cloud-marks";
import { cloudCopyState } from "./data-summary";
import {
  useActivity,
  useCloudMarks,
  useConversations,
  useGoal,
  useSettings,
} from "./hooks";
import { outboxOp } from "./outbox";
import { storage, toSnapshot } from "./storage";
import { syncStatus, useSyncFailed } from "./sync-status";

/** Wait for changes to settle before uploading. */
const DEBOUNCE = 5_000;
/** How often a waiting deletion is tried again while YOVLO is open. */
const RETRY_EVERY = 60_000;

/**
 * Uploads and deletes run one after another, in every open panel together:
 * an upload in flight lands before the delete, never after it.
 */
const inOrder = <T>(run: () => Promise<T>) =>
  navigator.locks.request("yovlo:cloudCopy", run);

/**
 * Is `userId` the account the server sees right now? The panel's own session
 * can be a moment old when someone signed in to another account in a tab.
 */
const isSignedIn = async (userId: string) =>
  (await authClient.getSession())?.user.id === userId;

/**
 * Deletes the cloud copy of `userId` if that was asked for and still stands.
 * True when nothing is left to delete; a failure keeps the request.
 */
const deletePending = (userId: string) =>
  inOrder(async () => {
    const at = (await readMarks(CLOUD_MARKS.pending))[userId];
    if (at === undefined) return true;
    try {
      if (!(await isSignedIn(userId))) throw new Error("not this account");
      // The server checks the account too, and refuses any other.
      await handle(api.yovlo.sync.$delete)({ json: { userId } });
    } catch (error) {
      syncStatus.fail(userId);
      logger.warn("[yovlo] sync delete failed", error);
      return false;
    }
    await dropMark(CLOUD_MARKS.copies, userId);
    // The switch is per device: another account may have turned it on while
    // this one waited. This account said off, so the copy must not come back.
    if (
      (await readMarks(CLOUD_MARKS.pending))[userId] === at &&
      (await storage.getSettings()).cloudSync
    )
      await storage.setSettings({ cloudSync: false });
    await dropMark(CLOUD_MARKS.pending, userId, at);
    syncStatus.ok();
    return true;
  });

/**
 * Settings → Sync. Off: the request to delete the copy is saved first, so a
 * closed panel can't lose it; `useCloudDelete` carries it out. On again: this
 * account's request is dropped, so the fresh copy stays.
 */
export const setCloudSync = async (userId: string, cloudSync: boolean) => {
  if (cloudSync) await dropMark(CLOUD_MARKS.pending, userId);
  else await addMark(CLOUD_MARKS.pending, userId);
  syncStatus.ok();
  await storage.setSettings({ cloudSync });
};

/**
 * Settings → Delete all data: when signed in, saves the request to delete the
 * cloud copy, then wipes the device, then deletes the copy. False when the
 * copy couldn't be deleted yet; `useCloudDelete` keeps trying.
 */
export const deleteAllData = async (userId: string | null) => {
  if (userId) await setCloudSync(userId, false);
  await outboxOp({ kind: "wipe" });
  return userId ? deletePending(userId) : true;
};

/**
 * Deletes the signed-in account's cloud copy when that is waiting: at once,
 * then every minute, when back online and on Retry, until it worked.
 */
export const useCloudDelete = () => {
  const userId = useAccount().user?.id ?? null;
  const pending = useCloudMarks(CLOUD_MARKS.pending);
  const at = userId === null ? undefined : pending[userId];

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

/** Where the synced data is right now, for the signed-in account (or none). */
export const useCloudCopy = (userId: string | null) => {
  const { cloudSync } = useSettings();
  const pending = useCloudMarks(CLOUD_MARKS.pending);
  const copies = useCloudMarks(CLOUD_MARKS.copies);
  const failed = useSyncFailed(userId);
  return cloudCopyState({ userId, cloudSync, pending, copies, failed });
};

/**
 * Opt-in cloud sync, run by the panel: uploads the dashboard snapshot after
 * changes; turning sync off deletes the cloud copy.
 */
export const useCloudSync = () => {
  useCloudDelete();
  const { user } = useAccount();
  const { cloudSync } = useSettings();
  const pending = useCloudMarks(CLOUD_MARKS.pending);
  const goal = useGoal();
  const conversations = useConversations();
  const activity = useActivity();

  const userId = user?.id ?? null;
  const enabled = cloudSync && userId !== null && pending[userId] === undefined;

  useEffect(() => {
    if (!enabled) return;
    const send = async () => {
      // Decided when its turn comes: sync may be off by now, in any panel.
      const { cloudSync: isOn } = await storage.getSettings();
      const waiting = await readMarks(CLOUD_MARKS.pending);
      if (!isOn || waiting[userId] !== undefined) return;
      if (!(await isSignedIn(userId))) return;
      // Before sending: from here on a copy may exist, even if this fails.
      await addMark(CLOUD_MARKS.copies, userId);
      await handle(api.yovlo.sync.$put)({
        json: toSnapshot(goal, conversations, activity),
      });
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
