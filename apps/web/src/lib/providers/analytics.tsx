"use client";

import { SpeedInsights } from "@vercel/speed-insights/next";

import { Provider } from "@workspace/analytics-web";

import { useMeasurementConsent } from "~/lib/consent/store";

/**
 * Loads analytics and real-user speed data (Speed Insights) once the
 * visitor allows measurement. Every page.
 */
export const AnalyticsProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const enabled = useMeasurementConsent();

  return (
    <Provider enabled={enabled}>
      {children}
      {enabled ? <SpeedInsights /> : null}
    </Provider>
  );
};
