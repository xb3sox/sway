"use client";

import { useEffect, useSyncExternalStore } from "react";

import {
  clearContext,
  FlagsProvider as Provider,
  setContext,
} from "@workspace/flags-web";

import { authClient } from "~/lib/auth/client";

export const FlagsProvider = ({ children }: { children: React.ReactNode }) => {
  const session = authClient.useSession();
  // OpenFeatureProvider renders a server/client-divergent tree in production
  // (full-document hydration mismatch, React #418 on every page), and no
  // flag consumer needs SSR — the context mounts after hydration.
  // False on the server snapshot, true on the client after hydration.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  useEffect(() => {
    if (session.isPending) {
      return;
    }

    if (session.data?.user) {
      const { id, email, name } = session.data.user;
      void setContext({ targetingKey: id, email, name });
      return;
    }

    void clearContext();
  }, [session]);

  if (!mounted) {
    return <>{children}</>;
  }

  return <Provider>{children}</Provider>;
};
