import { useEffect } from "react";

import { authClient } from "~/lib/auth";

/**
 * The extension shares the web session cookie, and better-auth's client
 * caches an early null while the cookie is still being established right
 * after a web sign-in — the user then sees a stale sign-in gate. Revalidate
 * whenever an extension surface becomes visible again.
 */
export const useSessionRefreshOnFocus = () => {
  const session = authClient.useSession();
  const refetch = session.refetch;

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void refetch();
      }
    };

    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);

    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [refetch]);

  return session;
};
