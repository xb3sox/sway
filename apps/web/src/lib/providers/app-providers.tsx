import { NuqsAdapter } from "nuqs/adapters/next/app";

import { QueryClientProvider } from "~/lib/query/client";
import { ImpersonatingBanner } from "~/modules/admin/users/user/impersonating-banner";
import { Toaster } from "~/modules/common/toast";

import { AnalyticsIdentity } from "./analytics-identity";
import { FlagsProvider } from "./flags";
import { MonitoringProvider } from "./monitoring";

/**
 * Data fetching, URL state, session-aware analytics, monitoring, flags and
 * toasts: for the auth, dashboard and admin areas and the interactive
 * marketing pages (pricing). Not part of the landing page's JavaScript.
 */
interface AppProvidersProps {
  readonly children: React.ReactNode;
  /** Off where the layout already mounts one (marketing pages). */
  readonly toaster?: boolean;
}

export const AppProviders = ({
  children,
  toaster = true,
}: AppProvidersProps) => (
  <QueryClientProvider>
    <NuqsAdapter>
      <AnalyticsIdentity />
      <MonitoringProvider>
        <FlagsProvider>
          <ImpersonatingBanner />
          {children}
          {toaster ? <Toaster /> : null}
        </FlagsProvider>
      </MonitoringProvider>
    </NuqsAdapter>
  </QueryClientProvider>
);
