import { logger } from "@workspace/shared/logger";

import type { MonitoringProviderClientStrategy } from "../types";

// Keyless provider: errors go to the browser console. No service receives
// them. Switch `providers/*.ts` to `sentry` or `posthog` for real tracking.
export const strategy = {
  captureException: (exception) => {
    logger.error(exception);
  },
  identify: <T extends { id: string }>(_user: T | null) => {
    /* Nothing to identify without a monitoring service */
  },
  initialize: () => {
    /* Nothing to initialize */
  },
  onRouterTransitionStart: () => {
    /* Nothing to record */
  },
} satisfies MonitoringProviderClientStrategy;
