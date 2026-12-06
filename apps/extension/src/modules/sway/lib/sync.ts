import { useEffect, useRef } from "react";

import { handle } from "@workspace/api/utils";
import { logger } from "@workspace/shared/logger";

import { api } from "~/lib/api";

import { useAccount } from "./account";
import { useActivity, useConversations, useGoal, useSettings } from "./hooks";
import { outboxOp } from "./outbox";
import { toSnapshot } from "./storage";

/** Wait for changes to settle before uploading. */
const DEBOUNCE = 5_000;

/** Uploads and deletes run one after another, in order. */
let queue: Promise<unknown> = Promise.resolve();

/** Deletes the cloud copy after any upload still in flight; true when it went. */
const deleteCloudCopy = () => {
  const run = queue.then(() => handle(api.sway.sync.$delete)());
  queue = run.catch((error: unknown) =>
    logger.warn("[sway] sync delete failed", error),
  );
  return run.then(
    () => true,
    () => false,
  );
};

/**
 * Settings → Delete all data: wipes the device first (sync turns off, so no
 * new upload starts), then, when signed in, the cloud copy. False when the
 * cloud delete failed.
 */
export const deleteAllData = async (signedIn: boolean) => {
  await outboxOp({ kind: "wipe" });
  return signedIn ? deleteCloudCopy() : true;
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
  const wasOn = useRef(false);

  const enabled = cloudSync && !!user;

  useEffect(() => {
    if (!enabled) return;
    wasOn.current = true;
    const timer = setTimeout(() => {
      queue = queue.then(() =>
        handle(api.sway.sync.$put)({
          json: toSnapshot(goal, conversations, activity),
        }).catch((error: unknown) => logger.warn("[sway] sync failed", error)),
      );
    }, DEBOUNCE);
    return () => clearTimeout(timer);
  }, [enabled, goal, conversations, activity]);

  useEffect(() => {
    if (cloudSync || !user || !wasOn.current) return;
    wasOn.current = false;
    // After any upload still in flight, so the copy can't come back.
    void deleteCloudCopy();
  }, [cloudSync, user]);
};
