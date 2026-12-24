import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createContext, useContext } from "react";

import { useCloudAi, useCloudConsent, useSettings } from "./hooks";
import {
  builtinStatus,
  chainOf,
  cloudAllowed,
  isOllamaSetUp,
  isSetUp,
} from "./llm";

import type { useAccount } from "./account";
import type { BuiltinStatus } from "./llm";
import type { Settings } from "./storage";

/**
 * What someone without a working AI has to do before YOVLO can draft:
 * - connect: nothing is set up
 * - cloudOff: the plan includes YOVLO Cloud, the user has not turned it on
 * - planEnded: Cloud was on, and the plan no longer includes it
 */
export type AiNeed = "connect" | "cloudOff" | "planEnded";

export interface AiNeedInput {
  settings: Settings;
  /** The browser's own AI; null until it answered. */
  builtin: BuiltinStatus | null;
  account: {
    userId: string | null;
    isPending: boolean;
    /** The plan includes YOVLO Cloud. */
    cloudAi: boolean;
    /** Only a real answer from the server has one. */
    plan?: string;
    hasOpenSubscription?: boolean;
  };
  /** The stored eligibility and opt-in: what drafting itself goes by. */
  cloudAi: boolean;
  consent: string | null;
}

/** The one place that decides it. null: an AI is set up, or nobody knows yet. */
export const aiNeed = ({
  settings,
  builtin,
  account,
  cloudAi,
  consent,
}: AiNeedInput): AiNeed | null => {
  // Another account's opt-in is dropped a moment after signing in.
  const isMine = account.userId === null || consent === account.userId;
  const allowed = isMine && cloudAllowed(cloudAi, consent);
  const isReady = chainOf(settings, allowed).some((p) =>
    // These two are always tried, set up or not.
    p === "builtin"
      ? builtin === "available"
      : p === "ollama"
        ? isOllamaSetUp(settings)
        : isSetUp(p, settings, allowed),
  );
  if (isReady || builtin === null || account.isPending) return null;

  // With one other AI picked, Cloud would not be tried.
  const usesCloud =
    settings.aiProvider === "auto" || settings.aiProvider === "cloud";
  if (!usesCloud || account.userId === null) return "connect";
  if (account.cloudAi) return isMine ? "connect" : "cloudOff";
  // No answer about the plan, or a payment that is due, is not an end.
  const hasEnded =
    isMine && account.plan !== undefined && !account.hasOpenSubscription;
  return hasEnded ? "planEnded" : "connect";
};

/**
 * For the app shell. `screen` changes on navigation and asks the browser again,
 * only where a draft `canBeAsked`: Chromium can crash a page that asks while it
 * starts and is then reloaded.
 */
export const useAiNeedState = (
  account: ReturnType<typeof useAccount>,
  screen: string,
  canBeAsked: boolean,
): AiNeed | null => {
  const settings = useSettings();
  const cloudAi = useCloudAi();
  const consent = useCloudConsent();
  const { data: builtin = null } = useQuery({
    queryKey: ["yovlo", "builtin", screen],
    queryFn: builtinStatus,
    networkMode: "always",
    enabled: canBeAsked,
    placeholderData: keepPreviousData,
  });

  return aiNeed({
    settings,
    builtin,
    account: { ...account, userId: account.user?.id ?? null },
    cloudAi,
    consent,
  });
};

/** Set once by the app shell, read wherever a draft can be asked for. */
export const AiNeedContext = createContext<AiNeed | null>(null);
export const useAiNeed = () => useContext(AiNeedContext);
