import { AsyncLocalStorage } from "node:async_hooks";

import { reportFailure } from "@workspace/monitoring-web/server";
import { logger } from "@workspace/shared/logger";
import { redact } from "@workspace/shared/utils";

/** What Better Auth logs when a task after the answer fails. */
const BACKGROUND_TASK = "Failed to run background task:";

/**
 * What Better Auth logs when Google or Apple sign-in breaks. The visitor only
 * gets a redirect, whose address can also be written by hand, so our own log
 * decides (a test keeps these in step with the library).
 */
export const CALLBACK_FAILURES: Record<string, string> = {
  "Failed to validate authorization code": "invalid_code",
  "Unable to get user info": "unable_to_get_user_info",
  "Unable to derive provider account identity": "unable_to_get_user_info",
  "Unable to create OAuth user": "unable_to_create_user",
  unable_to_create_session: "unable_to_create_session",
};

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
  logger[level](redact(message), ...args.map((arg) => redact(arg)));
  if (level !== "error") return;

  const error = args.find((arg) => arg instanceof Error) ?? message;
  if (message === BACKGROUND_TASK) {
    reportFailure(error, { area: "sign-in" });
    return;
  }

  if (Object.hasOwn(CALLBACK_FAILURES, message)) {
    reportFailure(error instanceof Error ? error : new Error(message), {
      area: "sign-in",
      route: "/api/auth/callback/:id",
      code: CALLBACK_FAILURES[message],
    });
    return;
  }

  keepFailure(error);
};

/** Why the current request fails, for whoever handles it. */
export const keepFailure = (error: unknown) => {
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
