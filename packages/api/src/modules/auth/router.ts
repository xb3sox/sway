import { Hono } from "hono";

import { ERROR_MESSAGES } from "@workspace/auth";
import { handleAuth } from "@workspace/auth/server";
import { captureException } from "@workspace/monitoring-web/server";
import { HttpStatusCode } from "@workspace/shared/constants";
import { HttpException, isHttpStatus } from "@workspace/shared/utils";

import type { AuthErrorCode } from "@workspace/auth";

const FAILURE = { route: "/api/auth/*" };

/** Better Auth's codes for a sign-in that broke on our or the provider's side. */
const CALLBACK_FAILURE =
  /^(invalid_code|unable_to_\w+|oauth_provider_not_found|issuer_\w+|nonce_binding_missing|no_callback_url)$/;

/** A failed Google or Apple sign-in is a redirect with `?error=`, not a 5xx. */
const getCallbackFailure = (request: Request, response: Response) => {
  const location = response.headers.get("location");
  if (!location || !new URL(request.url).pathname.includes("/auth/callback/")) {
    return null;
  }

  const code = URL.canParse(location, request.url)
    ? new URL(location, request.url).searchParams.get("error")
    : null;
  return code && CALLBACK_FAILURE.test(code) ? code : null;
};

export const authRouter = new Hono().on(["GET", "POST"], "*", async (c) => {
  const { response: res, error } = await handleAuth(c.req.raw);

  if (["2", "3"].includes(res.status.toString().slice(0, 1))) {
    const code = getCallbackFailure(c.req.raw, res);
    if (code) {
      captureException(
        Object.assign(new Error("Sign-in callback failed", { cause: error }), {
          code,
        }),
        FAILURE,
      );
    }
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

  // Our database failed, but the answer is a 4xx. A 5xx is reported by `onError`.
  if (
    res.status < 500 &&
    typeof json?.code === "string" &&
    /^FAILED_TO_(CREATE|UPDATE)_/.test(json.code)
  ) {
    captureException(exception, FAILURE);
  }

  throw exception;
});
