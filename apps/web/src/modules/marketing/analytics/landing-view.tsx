"use client";

import { useEffect, useRef } from "react";

import { useMeasurementConsent } from "~/lib/consent/store";
import {
  FunnelEvent,
  funnelData,
  trackFunnel,
} from "~/modules/marketing/analytics/funnel";

/** Records one landing view per visit, once measurement consent is given. */
export const LandingView = ({ locale }: { locale: string }) => {
  const consented = useMeasurementConsent();
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current) return;
    const data = funnelData({ locale, search: window.location.search });
    sent.current = trackFunnel(FunnelEvent.LANDING_VIEW, data, consented);
  }, [consented, locale]);

  return null;
};
