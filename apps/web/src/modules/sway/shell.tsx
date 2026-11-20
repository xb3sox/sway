"use client";

import { useRouter } from "next/navigation";

import {
  OnboardingScreen,
  SwayShellProvider,
  setSwayApiClient,
  type SwayDestination,
} from "@workspace/sway";

import { pathsConfig } from "~/config/paths";
import { api } from "~/lib/api/client";
import { dashboardPageClassName } from "~/modules/common/layout/dashboard/inset";
import { TurboLink } from "~/modules/common/turbo-link";

// The shared screens fetch through the injected client; the web shell wires
// the browser client once at module load.
setSwayApiClient(api);

const HREFS: Record<SwayDestination, string> = {
  today: pathsConfig.dashboard.user.index,
  discover: pathsConfig.dashboard.user.discover,
  conversations: pathsConfig.dashboard.user.conversations.index,
  dates: pathsConfig.dashboard.user.dates,
  settings: pathsConfig.dashboard.user.settings.sway,
};

const href = (dest: SwayDestination, conversationId?: string) =>
  conversationId
    ? pathsConfig.dashboard.user.conversations.conversation(conversationId)
    : HREFS[dest];

/** Web-dashboard wiring for the shared SWAY screens. */
export const SwayShell = ({ children }: { children: React.ReactNode }) => {
  const router = useRouter();

  return (
    <SwayShellProvider
      value={{
        pageClassName: dashboardPageClassName,
        Link: ({ dest, conversationId, className, children, ...props }) => (
          <TurboLink
            href={href(dest, conversationId)}
            className={className}
            {...props}
          >
            {children}
          </TurboLink>
        ),
        navigate: (dest, conversationId) => {
          router.push(href(dest, conversationId));
        },
      }}
    >
      {children}
    </SwayShellProvider>
  );
};

/** Server pages cannot pass callbacks, so the exit wiring lives here. */
export const WebOnboardingScreen = () => {
  const router = useRouter();

  return (
    <SwayShell>
      <OnboardingScreen onExit={() => router.push(pathsConfig.index)} />
    </SwayShell>
  );
};
