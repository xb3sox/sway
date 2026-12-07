import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";

import { handle } from "@workspace/api/utils";

import { api } from "~/lib/api";
import { authClient } from "~/lib/auth";

import { markCheckout, planRefetchInterval } from "./plan-refresh";
import { storage } from "./storage";

/**
 * The signed-in user and whether their plan includes SWAY Cloud. Mirrors the
 * answer into storage so drafting (Tinder tab, background) can use it.
 */
export const useAccount = () => {
  const session = authClient.useSession();
  const user = session.data?.user ?? null;

  const cloud = useQuery({
    queryKey: ["sway", "cloud", user?.id],
    queryFn: () => handle(api.sway.cloud.$get)(),
    enabled: !!user,
    // Checkout happens in another tab: re-check on focus, and poll briefly
    // after Upgrade so the new plan shows up without a reinstall.
    refetchOnWindowFocus: "always",
    refetchInterval: (query) => planRefetchInterval(query.state.data?.cloudAi),
  });

  const cloudAi = !!user && cloud.data?.cloudAi === true;
  const isPending = session.isPending || (!!user && cloud.isPending);

  useEffect(() => {
    if (!isPending) void storage.setCloudAi(cloudAi);
  }, [isPending, cloudAi]);

  // Cloud consent belongs to the account that gave it: a different account
  // signing in starts opted out.
  const userId = user?.id;
  useEffect(() => {
    if (userId) void dropOtherConsent(userId);
  }, [userId]);

  const watchCheckout = () => {
    markCheckout();
    if (user) void cloud.refetch();
  };

  return { user, plan: cloud.data?.plan, cloudAi, isPending, watchCheckout };
};

const dropOtherConsent = async (userId: string) => {
  const consent = await storage.getCloudConsent();
  if (consent !== null && consent !== userId)
    await storage.setCloudConsent(null);
};
