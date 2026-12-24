import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createContext, useContext, useMemo } from "react";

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
 * - paymentDue: the plan is there, and waits for a payment
 * - planEnded: the plan is over
 */
export type AiNeed = "connect" | "cloudOff" | "paymentDue" | "planEnded";

export interface AiNeedInput {
  settings: Settings;
  /** The browser's own AI; null until it answered. */
  builtin: BuiltinStatus | null;
  account: {
    userId: string | null;
    isPending: boolean;
    /** The plan includes YOVLO Cloud. */
    cloudAi: boolean;
    hasOpenSubscription?: boolean;
    hasEndedPlan?: boolean;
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
  // Cloud is on and yet refused: why it did says more than a next step.
  if (account.cloudAi) return isMine ? null : "cloudOff";
  if (account.hasOpenSubscription) return "paymentDue";
  return account.hasEndedPlan ? "planEnded" : "connect";
};

/**
 * Auto also tries an Ollama nobody tested, and it may well be running: Write
 * stays next to the notice. Once it answers, it counts as set up.
 */
export const canTryAnyway = (settings: Settings, allowed: boolean): boolean =>
  chainOf(settings, allowed).includes("ollama");

export interface AiNeedState {
  need: AiNeed | null;
  /** A draft can still be asked for: something untested may answer. */
  canTry: boolean;
}

/**
 * For the app shell. `screen` changes on navigation and asks the browser again,
 * only where a draft `canBeAsked`: Chromium can crash a page that asks while it
 * starts and is then reloaded.
 */
export const useAiNeedState = (
  account: ReturnType<typeof useAccount>,
  screen: string,
  canBeAsked: boolean,
): AiNeedState => {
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

  const need = aiNeed({
    settings,
    builtin,
    account: { ...account, userId: account.user?.id ?? null },
    cloudAi,
    consent,
  });
  const canTry = canTryAnyway(settings, cloudAllowed(cloudAi, consent));
  return useMemo(() => ({ need, canTry }), [need, canTry]);
};

/** Set once by the app shell, read wherever a draft can be asked for. */
export const AiNeedContext = createContext<AiNeedState>({
  need: null,
  canTry: false,
});
export const useAiNeed = () => useContext(AiNeedContext);
