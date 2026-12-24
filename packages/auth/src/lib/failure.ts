import { AsyncLocalStorage } from "node:async_hooks";

import { reportFailure } from "@workspace/monitoring-web/server";
import { logger } from "@workspace/shared/logger";

/** What Better Auth logs when a task after the answer fails. */
const BACKGROUND_TASK = "Failed to run background task:";

const requests = new AsyncLocalStorage<{ error?: unknown }>();

/**
 * Better Auth's log. It answers a failure with an empty 500 and tells only
 * the log why, so the error is kept here for whoever handles the request.
 */
export const logAuth = (
  level: "info" | "warn" | "error" | "debug",
  message: string,
  ...args: unknown[]
) => {
  logger[level](message, ...args);
  if (level !== "error") return;

  const error = args.find((arg) => arg instanceof Error) ?? message;
  if (message === BACKGROUND_TASK) {
    reportFailure(error, { area: "sign-in" });
    return;
  }

  const request = requests.getStore();
  if (request) request.error = error;
};

/** The answer, with the last error Better Auth logged while making it. */
export const withAuthFailure = (handle: () => Promise<Response>) => {
  const request: { error?: unknown } = {};
  return requests.run(request, async () => ({
    response: await handle(),
    error: request.error,
  }));
};
