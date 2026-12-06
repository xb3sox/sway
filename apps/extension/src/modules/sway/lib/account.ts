import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";

import { handle } from "@workspace/api/utils";

import { api } from "~/lib/api";
import { authClient } from "~/lib/auth";

import { useCloudAi } from "./hooks";
import { planState } from "./plan-state";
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
  });

  const stored = useCloudAi();
  const { cloudAi, mirror } = planState({
    signedIn: !!user,
    fetched: cloud.data?.cloudAi,
    failed: !!session.error || cloud.isError,
    stored,
  });
  const isPending = session.isPending || (!!user && cloud.isPending);

  useEffect(() => {
    if (!isPending && mirror !== null) void storage.setCloudAi(mirror);
  }, [isPending, mirror]);

  // Cloud consent belongs to the account that gave it: a different account
  // signing in starts opted out.
  const userId = user?.id;
  useEffect(() => {
    if (userId) void dropOtherConsent(userId);
  }, [userId]);

  return { user, plan: cloud.data?.plan, cloudAi, isPending };
};

const dropOtherConsent = async (userId: string) => {
  const consent = await storage.getCloudConsent();
  if (consent !== null && consent !== userId)
    await storage.setCloudConsent(null);
};
