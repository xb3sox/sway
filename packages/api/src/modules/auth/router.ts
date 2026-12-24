import { Hono } from "hono";

import { ERROR_MESSAGES } from "@workspace/auth";
import { handleAuth } from "@workspace/auth/server";
import { captureException } from "@workspace/monitoring-web/server";
import { HttpStatusCode } from "@workspace/shared/constants";
import { HttpException, isHttpStatus } from "@workspace/shared/utils";

import type { AuthErrorCode } from "@workspace/auth";

const FAILURE = { route: "/api/auth/*" };

/** Our database failed, but Better Auth answers with a 4xx. */
const SAVE_FAILURES = new Set([
  "FAILED_TO_CREATE_USER",
  "FAILED_TO_CREATE_SESSION",
  "FAILED_TO_CREATE_VERIFICATION",
  "FAILED_TO_UPDATE_USER",
]);

export const authRouter = new Hono().on(["GET", "POST"], "*", async (c) => {
  const { response: res, error } = await handleAuth(c.req.raw);

  if (["2", "3"].includes(res.status.toString().slice(0, 1))) {
    return res;
  }

  const text = await res.text();
  const json = (() => {
    try {
      return JSON.parse(text) as { code: AuthErrorCode; message: string };
    } catch {
      return null;
    }
  })();

  const exception = new HttpException(
    isHttpStatus(res.status)
      ? res.status
      : HttpStatusCode.INTERNAL_SERVER_ERROR,
    {
      ...(json &&
        (json.code in ERROR_MESSAGES
          ? {
              code: ERROR_MESSAGES[json.code as keyof typeof ERROR_MESSAGES],
            }
          : { code: json.code, message: json.message })),
      cause: error,
    },
  );

  // A 5xx is reported by `onError`.
  if (res.status < 500 && json && SAVE_FAILURES.has(json.code)) {
    captureException(exception, FAILURE);
  }

  throw exception;
});
