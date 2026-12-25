import { Hono } from "hono";

import { ERROR_MESSAGES } from "@workspace/auth";
import { withEmailAdmission } from "@workspace/auth/email-gate";
import { auth, handleAuth } from "@workspace/auth/server";
import { HttpStatusCode } from "@workspace/shared/constants";
import { HttpException, isHttpStatus } from "@workspace/shared/utils";

import type { AuthErrorCode } from "@workspace/auth";

const MESSAGES = {
  ...ERROR_MESSAGES,
  // Our own, from the email limits.
  EMAIL_UNAVAILABLE: "auth:error.emailUnavailable",
  EMAIL_LIMIT_REACHED: "auth:error.emailLimitReached",
  INVITATIONS_USED_UP: "auth:error.invitationLimitReached",
};

export const authRouter = new Hono().on(["GET", "POST"], "*", async (c) => {
  const res = await withEmailAdmission(() => handleAuth(c.req.raw), auth.api);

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

  // Better Auth's own limit sends English text and no code.
  if (
    res.status === HttpStatusCode.TOO_MANY_REQUESTS &&
    !(json && json.code in MESSAGES)
  ) {
    throw new HttpException(res.status, { code: "auth:error.tooManyRequests" });
  }

  throw new HttpException(
    isHttpStatus(res.status)
      ? res.status
      : HttpStatusCode.INTERNAL_SERVER_ERROR,
    json
      ? json.code in MESSAGES
        ? {
            code: MESSAGES[json.code as keyof typeof MESSAGES],
          }
        : json
      : undefined,
  );
});
