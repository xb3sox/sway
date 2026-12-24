import { getFailure } from "~/lib/query/failure";

/** What the server said, from an error `authClient` throws. */
export const getAuthFailure = (error: unknown) => {
  const { status, code } = getFailure(error);
  return { status, code };
};

const CANCELLED = "auth:error.authCancelled";

/**
 * What the browser says when somebody closes the prompt, or lets it time out.
 * It says no more than that, so other refusals look the same.
 */
const CANCELS = new Set([
  "ERROR_CEREMONY_ABORTED",
  "ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY",
]);

/** `authClient`'s names for whatever else it caught, a lost answer included. */
const CAUGHT = new Set(["AUTH_CANCELLED", "UNKNOWN_ERROR"]);

interface PasskeyFailure {
  readonly status: number;
  readonly statusText: string;
  readonly code?: string;
  readonly message?: string;
}

interface PasskeyAttempt {
  /** The browser made its part, and we asked the server to check it. */
  readonly isSent: boolean;
  /** Offered while the page loads: nobody asked, so nothing went wrong. */
  readonly isAutoFill?: boolean;
}

const getPasskeyCode = (code: string, { isAutoFill }: PasskeyAttempt) => {
  if (!code.startsWith("ERROR_") && !CAUGHT.has(code)) return code;
  if (isAutoFill || CANCELS.has(code)) return CANCELLED;
  return code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED"
    ? "auth:error.passkey.alreadyAdded"
    : "auth:error.passkey.verificationFailed";
};

/**
 * Passkeys return what went wrong instead of throwing it. What the browser
 * says never reaches our server, which would have translated it.
 */
export const toPasskeyError = (
  { status, statusText, code = "", message = statusText }: PasskeyFailure,
  attempt: PasskeyAttempt,
) =>
  attempt.isSent && CAUGHT.has(code)
    ? new TypeError(message) // Like `fetch`: no answer came back.
    : Object.assign(new Error(message), {
        status,
        error: { code: getPasskeyCode(code, attempt), message },
      });

export const isPasskeyCancelled = (error: unknown) =>
  getFailure(error).code === CANCELLED;
