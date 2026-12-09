import { logger } from "@workspace/shared/logger";

import type { MonitoringProviderServerStrategy } from "../types";

// Keyless provider: errors go to the server log (visible in the host's
// runtime logs). No service receives them.
export const strategy = {
  captureException: (exception, extra) => {
    logger.error(exception, "Captured exception", extra);
  },
  initialize: () => {
    /* Nothing to initialize */
  },
  onRequestError: (error, request) => {
    logger.error(error, "Request error", {
      path: request.path,
      method: request.method,
    });
  },
} satisfies MonitoringProviderServerStrategy;
