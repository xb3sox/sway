import { ACCOUNT_DELETION_BLOCKED } from "@workspace/auth";

interface Answer {
  readonly code?: string;
  readonly message?: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const text = (value: unknown) =>
  typeof value === "string" && value ? value : undefined;

const readAnswer = (value: unknown): Answer =>
  isRecord(value)
    ? { code: text(value.code), message: text(value.message) }
    : {};

/** What the server said, from an error `authClient` or a request throws. */
export const getFailure = (error: unknown): Answer & { status?: number } => {
  if (!isRecord(error)) return {};
  const status = typeof error.status === "number" ? error.status : undefined;
  // `authClient` puts the answer in `error`; its own message is just the status.
  return status === undefined && !isRecord(error.error)
    ? readAnswer(error)
    : { status, ...readAnswer(error.error) };
};

/** Codes of the sign-in library that we have words for. */
const KNOWN = new Map([
  [ACCOUNT_DELETION_BLOCKED, "auth:error.accountDeletionBlocked"],
]);

const GENERAL = "common:error.general";

/** The session ended, or is too old for what was asked. */
const SIGN_IN_AGAIN = new Set([
  "UNAUTHORIZED",
  "SESSION_EXPIRED",
  "SESSION_NOT_FRESH",
]);

/** `namespace:key`, translated by us. Other codes come with English words. */
const isTranslated = (code: string) => code.includes(":") && code !== GENERAL;

/**
 * Why a request failed: a translation key, and the words to use when the page
 * does not have that key. Every failed request becomes text here.
 */
export const describeFailure = (
  error: unknown,
): { key: string; message?: string } => {
  // What `fetch` throws, in every browser, when no answer came back.
  if (error instanceof TypeError) return { key: "common:error.offline" };

  const { status, code, message } = getFailure(error);
  if (code && isTranslated(code)) {
    return message ? { key: code, message } : { key: code };
  }
  const known = code && KNOWN.get(code);
  if (known) return { key: known };
  if (code && SIGN_IN_AGAIN.has(code)) {
    return { key: "common:error.signInAgain" };
  }
  if (status === 429) return { key: "common:error.tooMany" };
  if (status && status >= 500) return { key: "common:error.server" };

  // An error of our own, not an answer: its words are meant to be read.
  return message && !status && !code
    ? { key: GENERAL, message }
    : { key: GENERAL };
};
