"use client";

import { Provider } from "@workspace/analytics-web";

import { useMeasurementConsent } from "~/lib/consent/store";

/** Loads analytics once the visitor allows measurement. Every page. */
export const AnalyticsProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const enabled = useMeasurementConsent();

  return <Provider enabled={enabled}>{children}</Provider>;
};
