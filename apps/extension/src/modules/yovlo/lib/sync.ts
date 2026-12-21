import { useEffect, useRef } from "react";
import { storage as browserStorage } from "wxt/utils/storage";

import { handle } from "@workspace/api/utils";
import { logger } from "@workspace/shared/logger";

import { api } from "~/lib/api";

import { useAccount } from "./account";
import { useActivity, useConversations, useGoal, useSettings } from "./hooks";
import { outboxOp } from "./outbox";
import { toSnapshot } from "./storage";
import { syncStatus } from "./sync-status";

/** Wait for changes to settle before uploading. */
const DEBOUNCE = 5_000;

/** Uploads and deletes run one after another, in order. */
let queue: Promise<unknown> = Promise.resolve();
/** Bumped by each delete: an upload scheduled before it never runs. */
let epoch = 0;

/** Deletes the cloud copy after any upload still in flight; true when it went. */
const deleteCloudCopy = () => {
  epoch += 1;
  const run = queue.then(() => handle(api.yovlo.sync.$delete)());
  queue = run.catch((error: unknown) =>
    logger.warn("[yovlo] sync delete failed", error),
  );
  return run.then(
    () => true,
    () => false,
  );
};

/**
 * The account whose cloud copy still has to go. Set after the wipe, so it
 * survives it; retried when that account opens the panel again.
 */
const PENDING_ITEM = "local:cloudDeletePending" as const;

/** Deletes the pending cloud copy of `userId`; clears the mark once it went. */
const deletePending = async (userId: string) => {
  if (!(await deleteCloudCopy())) return false;
  if ((await browserStorage.getItem<string>(PENDING_ITEM)) === userId)
    await browserStorage.removeItem(PENDING_ITEM);
  return true;
};

/**
 * Settings → Delete all data: wipes the device first (sync turns off, so no
 * new upload starts), then, when signed in, the cloud copy. A failed cloud
 * delete stays pending and is retried; false when it failed this time.
 */
export const deleteAllData = async (userId: string | null) => {
  // Before the wipe resolves: a pending upload must not land after the delete.
  if (userId) epoch += 1;
  await outboxOp({ kind: "wipe" });
  if (!userId) return true;
  await browserStorage.setItem(PENDING_ITEM, userId);
  return deletePending(userId);
};

/**
 * Opt-in cloud sync, run by the panel: uploads the dashboard snapshot after
 * changes; turning sync off deletes the cloud copy.
 */
export const useCloudSync = () => {
  const { user } = useAccount();
  const { cloudSync } = useSettings();
  const goal = useGoal();
  const conversations = useConversations();
  const activity = useActivity();
  /** The account whose cloud copy exists (sync was on), if any. */
  const onFor = useRef<string | null>(null);

  const userId = user?.id ?? null;
  const enabled = cloudSync && userId !== null;

  // A Delete all data whose cloud delete failed: retry it for that account.
  useEffect(() => {
    if (!userId) return;
    void browserStorage
      .getItem<string>(PENDING_ITEM)
      .then((pending) => (pending === userId ? deletePending(userId) : false));
  }, [userId]);

  useEffect(() => {
    if (!enabled) return;
    onFor.current = userId;
    const at = epoch;
    const upload = () => {
      queue = queue.then(() =>
        at === epoch
          ? handle(api.yovlo.sync.$put)({
              json: toSnapshot(goal, conversations, activity),
            })
              .then(syncStatus.ok)
              .catch((error: unknown) => {
                syncStatus.fail(userId);
                logger.warn("[yovlo] sync failed", error);
              })
          : undefined,
      );
    };
    const timer = setTimeout(upload, DEBOUNCE);
    const stopRetry = syncStatus.onRetry(upload);
    return () => {
      clearTimeout(timer);
      stopRetry();
    };
  }, [enabled, userId, goal, conversations, activity]);

  useEffect(() => {
    if (cloudSync || userId === null || onFor.current !== userId) return;
    const remove = () => {
      onFor.current = null;
      // After any upload still in flight, so the copy can't come back.
      void deleteCloudCopy().then((ok) => {
        if (ok) return syncStatus.ok();
        // The cloud copy is still there: Retry deletes again, unless
        // another account took over sync meanwhile.
        onFor.current ??= userId;
        return syncStatus.fail(userId);
      });
    };
    remove();
    return syncStatus.onRetry(() => {
      if (onFor.current === userId) remove();
    });
  }, [cloudSync, userId]);
};
