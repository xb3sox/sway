"use client";

import { useEffect } from "react";

import { identify, reset } from "@workspace/analytics-web";

import { authClient } from "~/lib/auth/client";
import { useMeasurementConsent } from "~/lib/consent/store";

/**
 * Ties analytics to the signed-in user. Only in signed-in areas
 * (AppProviders), so marketing pages do not load the auth client.
 */
export const AnalyticsIdentity = () => {
  const session = authClient.useSession();
  const enabled = useMeasurementConsent();

  useEffect(() => {
    if (session.isPending) {
      return;
    }

    if (!enabled) {
      return reset();
    }

    if (session.data?.user) {
      const { id, email, name } = session.data.user;
      identify(id, { email, name });
    } else {
      reset();
    }
  }, [session, enabled]);

  return null;
};
