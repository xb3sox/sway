import { useEffect, useRef } from "react";

import { handle } from "@workspace/api/utils";
import { logger } from "@workspace/shared/logger";

import { api } from "~/lib/api";

import { useAccount } from "./account";
import { useActivity, useConversations, useGoal, useSettings } from "./hooks";
import { toSnapshot } from "./storage";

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

  const enabled = cloudSync && !!user;

  useEffect(() => {
    if (!enabled) return;
    wasOn.current = true;
    const timer = setTimeout(() => {
      void handle(api.sway.sync.$put)({
        json: toSnapshot(goal, conversations, activity),
      }).catch((error: unknown) => logger.warn("[sway] sync failed", error));
    }, DEBOUNCE);
    return () => clearTimeout(timer);
  }, [enabled, goal, conversations, activity]);

  useEffect(() => {
    if (cloudSync || !user || !wasOn.current) return;
    wasOn.current = false;
    void handle(api.sway.sync.$delete)().catch((error: unknown) =>
      logger.warn("[sway] sync delete failed", error),
    );
  }, [cloudSync, user]);
};
