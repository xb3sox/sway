import { useEffect, useRef } from "react";

import { handle } from "@workspace/api/utils";
import { logger } from "@workspace/shared/logger";

import { api } from "~/lib/api";

import { useAccount } from "./account";
import { useActivity, useConversations, useGoal, useSettings } from "./hooks";
import { toSnapshot } from "./storage";
import { syncStatus } from "./sync-status";

/** Wait for changes to settle before uploading. */
const DEBOUNCE = 5_000;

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
  /** Uploads and the delete run one after another, in order. */
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const enabled = cloudSync && !!user;

  useEffect(() => {
    if (!enabled) return;
    wasOn.current = true;
    const upload = () => {
      queue.current = queue.current.then(() =>
        handle(api.sway.sync.$put)({
          json: toSnapshot(goal, conversations, activity),
        })
          .then(syncStatus.ok)
          .catch((error: unknown) => {
            syncStatus.fail();
            logger.warn("[sway] sync failed", error);
          }),
      );
    };
    const timer = setTimeout(upload, DEBOUNCE);
    const stopRetry = syncStatus.onRetry(upload);
    return () => {
      clearTimeout(timer);
      stopRetry();
    };
  }, [enabled, goal, conversations, activity]);

  useEffect(() => {
    if (cloudSync || !user || !wasOn.current) return;
    const remove = () => {
      wasOn.current = false;
      // After any upload still in flight, so the copy can't come back.
      queue.current = queue.current.then(() =>
        handle(api.sway.sync.$delete)()
          .then(syncStatus.ok)
          .catch((error: unknown) => {
            syncStatus.fail();
            // The cloud copy is still there: Retry deletes again.
            wasOn.current = true;
            logger.warn("[sway] sync delete failed", error);
          }),
      );
    };
    remove();
    return syncStatus.onRetry(() => {
      if (wasOn.current) remove();
    });
  }, [cloudSync, user]);
};
