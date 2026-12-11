import { track as trackEvent } from "@vercel/analytics";
import { Analytics } from "@vercel/analytics/react";

import type { AnalyticsProviderClientStrategy } from "@workspace/analytics";

export const strategy = {
  Provider: ({ children, enabled = true }) => {
    return (
      <>
        {/* Before children: its effect sets up `window.va` first, so an
            event tracked from a child's mount effect isn't dropped. */}
        {enabled ? <Analytics /> : null}
        {children}
      </>
    );
  },
  track: trackEvent,
  identify: (_userId, _traits) => {
    // Vercel Web Analytics doesn't expose identify() on the client
  },
  reset: () => {
    // Vercel Web Analytics doesn't expose reset() on the client
  },
} satisfies AnalyticsProviderClientStrategy;
