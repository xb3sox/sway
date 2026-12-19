"use client";

import { useEffect } from "react";

import {
  clearContext,
  FlagsProvider as Provider,
  setContext,
} from "@workspace/flags-web";

import { authClient } from "~/lib/auth/client";

export const FlagsProvider = ({ children }: { children: React.ReactNode }) => {
  const session = authClient.useSession();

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

  // Rendered on the server too. Mounting it only after hydration swaps the
  // element above `children`, so React unmounted and rebuilt the whole page
  // (DOM, state, the LCP image) right after hydrating it.
  return <Provider>{children}</Provider>;
};
