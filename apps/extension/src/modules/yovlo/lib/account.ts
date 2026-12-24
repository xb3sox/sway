import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";

import { handle } from "@workspace/api/utils";

import { api } from "~/lib/api";
import { authClient } from "~/lib/auth";

import { useCloudAi, useCloudAiFor } from "./hooks";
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
    queryFn: () => handle(api.yovlo.cloud.$get)(),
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

  useEffect(() => {
    if (isPending || mirror === null) return;
    void storage.setCloudAi(mirror);
    void storage.setCloudAiFor(userId);
  }, [isPending, mirror, userId]);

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
    isPending,
    watchCheckout,
  };
};

const dropOtherConsent = async (userId: string) => {
  const consent = await storage.getCloudConsent();
  if (consent !== null && consent !== userId)
    await storage.setCloudConsent(null);
};
