import { logger } from "@workspace/shared/logger";
import { redact } from "@workspace/shared/utils";

import type { MonitoringProviderServerStrategy } from "../types";

// Keyless provider: errors go to the server log (visible in the host's
// runtime logs). No service receives them.
export const strategy = {
  captureException: (exception, extra) => {
    logger.error(redact(exception), "Captured exception", {
      ...extra,
      ...(typeof extra?.path === "string" && { path: redact(extra.path) }),
    });
  },
  initialize: () => {
    /* Nothing to initialize */
  },
  onRequestError: (error, request) => {
    logger.error(redact(error), "Request error", {
      path: redact(request.path),
      method: request.method,
    });
  },
} satisfies MonitoringProviderServerStrategy;
