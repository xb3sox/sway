"use client";

import { useMeasurementConsent } from "~/lib/consent/store";
import {
  FunnelEvent,
  funnelData,
  trackFunnel,
} from "~/modules/marketing/analytics/funnel";

import type { Store } from "~/modules/marketing/install/stores";

/** A store link that records `install_click` (with consent only). */
export const StoreAnchor = ({
  store,
  locale,
  href,
  children,
  ...props
}: React.ComponentProps<"a"> & { store: Store; locale: string }) => {
  const consented = useMeasurementConsent();

  return (
    <a
      {...props}
      href={href}
      onClick={() =>
        trackFunnel(
          FunnelEvent.INSTALL_CLICK,
          funnelData({ store, locale, search: window.location.search }),
          consented,
        )
      }
    >
      {children}
    </a>
  );
};
