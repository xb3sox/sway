import { useEffect } from "react";

import { identify, reset } from "@workspace/analytics-extension";

import { authClient } from "~/lib/auth";

export const AnalyticsProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const session = authClient.useSession();

  useEffect(() => {
    if (session.isPending) {
      return;
    }

    if (session.data?.user) {
      // The account id only: never email or name.
      identify(session.data.user.id, {});
    } else {
      reset();
    }
  }, [session]);

  return <>{children}</>;
};
