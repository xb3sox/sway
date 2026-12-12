"use client";

import { useConsent } from "@c15t/nextjs";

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
  const consented = useConsent("measurement");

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
