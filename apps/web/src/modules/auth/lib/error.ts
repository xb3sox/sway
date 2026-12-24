import { ERROR_MESSAGES } from "@workspace/auth";

import { getFailure } from "~/lib/query/failure";

/** What the server said, from an error `authClient` throws. */
export const getAuthFailure = (error: unknown) => {
  const { status, code } = getFailure(error);
  return { status, code };
};

interface PasskeyFailure {
  readonly status: number;
  readonly statusText: string;
  readonly code?: string;
  readonly message?: string;
}

const isKnown = (code: string): code is keyof typeof ERROR_MESSAGES =>
  code in ERROR_MESSAGES;

/**
 * Passkeys return what went wrong instead of throwing it. Some of it, like a
 * closed prompt, never reaches our server, which would have translated it.
 */
export const toPasskeyError = (failure: PasskeyFailure) => {
  const { status, statusText, code = "", message = statusText } = failure;
  return Object.assign(new Error(message), {
    status,
    error: { code: isKnown(code) ? ERROR_MESSAGES[code] : code, message },
  });
};
