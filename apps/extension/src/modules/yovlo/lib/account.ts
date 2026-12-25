import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";

import { handle } from "@workspace/api/utils";

import { api } from "~/lib/api";
import { authClient } from "~/lib/auth";

import { useCloudAi, useCloudAiFor, useFreeDrafts } from "./hooks";
import { markCheckout, planRefetchInterval } from "./plan-refresh";
import { planState } from "./plan-state";
import { storage } from "./storage";

/**
 * Who is signed in, without asking for the plan: a part that mounts inside the
 * account card must not start the plan check again.
 */
export const useSignedIn = () => {
  const session = authClient.useSession();
  const user = session.data?.user ?? null;
  return {
    user,
    /** Nobody could say who is signed in (e.g. opened offline). */
    isOffline: user === null && !!session.error,
  };
};

/**
 * The signed-in user and whether their plan includes YOVLO Cloud. Mirrors the
 * answer into storage so drafting (Tinder tab, background) can use it.
 */
export const useAccount = () => {
  const session = authClient.useSession();
  const user = session.data?.user ?? null;

  const cloud = useQuery({
    queryKey: ["yovlo", "cloud", user?.id],
    queryFn: async () => {
      const plan = await handle(api.yovlo.cloud.$get)();
      // Here, once per answer: a draft written since then knows better than a
      // cached one. An older server doesn't say.
      await storage.setFreeDrafts(plan.freeDrafts ?? null);
      return plan;
    },
    enabled: !!user,
    // Offline, fail (and keep the last plan) instead of pausing on a skeleton.
    networkMode: "always",
    // Checkout happens in another tab: re-check on focus, and poll briefly
    // after Upgrade so the new plan shows up without a reinstall.
    refetchOnWindowFocus: "always",
    refetchInterval: (query) => planRefetchInterval(query.state.data?.cloudAi),
  });

  const stored = useCloudAi();
  const storedFor = useCloudAiFor();
  const storedFree = useFreeDrafts();
  const userId = user?.id ?? null;
  const { cloudAi, mirror } = planState({
    userId,
    fetched: cloud.data?.cloudAi,
    failed: !!session.error || cloud.isError,
    stored,
    storedFor,
  });
  // Only a fresh "yes" from the server offers Plus: no answer means no offer.
  const plusOnSale = !cloud.isError && cloud.data?.plusOnSale === true;
  // Someone past due has no Cloud AI, but still has a subscription to manage.
  const hasOpenSubscription = cloud.data?.hasOpenSubscription === true;
  // They had a plan and it is over (an older server doesn't say).
  const hasEndedPlan = cloud.data?.hasEndedPlan === true;
  const isPending = session.isPending || (!!user && cloud.isPending);

  const hasAnswer = cloud.data !== undefined;
  // Free Cloud drafts left; null when none are offered (or a plan pays).
  const isMine = hasAnswer || (userId !== null && storedFor === userId);
  // Not while the check is on its way: a plan may have started since.
  const freeDrafts = isMine && !cloudAi && !isPending ? storedFree : null;

  useEffect(() => {
    if (isPending || mirror === null) return;
    void storage.setCloudAi(mirror);
    void storage.setCloudAiFor(userId);
    if (!hasAnswer) void storage.setFreeDrafts(null);
  }, [isPending, mirror, userId, hasAnswer]);

  // Cloud consent belongs to the account that gave it: a different account
  // signing in starts opted out.
  useEffect(() => {
    if (userId) void dropOtherConsent(userId);
  }, [userId]);

  // A draft was refused (stored: no) while this still says yes: ask again, and
  // let drafting use Cloud again if the plan is still there.
  const isStale = !!user && cloudAi && !stored;
  const { refetch } = cloud;
  useEffect(() => {
    if (!isStale) return;
    let isCurrent = true;
    void refetch().then(({ data, isSuccess }) =>
      isCurrent && isSuccess && data.cloudAi
        ? storage.setCloudAi(true)
        : undefined,
    );
    return () => {
      isCurrent = false;
    };
  }, [isStale, refetch]);

  const watchCheckout = () => {
    markCheckout();
    if (user) void cloud.refetch();
  };

  return {
    user,
    plan: cloud.data?.plan,
    cloudAi,
    plusOnSale,
    hasOpenSubscription,
    hasEndedPlan,
    freeDrafts,
    isPending,
    watchCheckout,
  };
};

const dropOtherConsent = async (userId: string) => {
  const consent = await storage.getCloudConsent();
  if (consent !== null && consent !== userId)
    await storage.setCloudConsent(null);
  const free = await storage.getFreeConsent();
  if (free !== null && free !== userId) await storage.setFreeConsent(null);
};
