/** Postgres "undefined_table": a migration hasn't reached this database. */
const UNDEFINED_TABLE = "42P01";

const codeOf = (error: unknown): unknown =>
  typeof error === "object" && error !== null && "code" in error
    ? error.code
    : undefined;

/** The error (or the driver error it wraps) says a table doesn't exist. */
export const isMissingTable = (error: unknown): boolean =>
  codeOf(error) === UNDEFINED_TABLE ||
  (typeof error === "object" &&
    error !== null &&
    "cause" in error &&
    codeOf(error.cause) === UNDEFINED_TABLE);

/** Error names that come from code, never from data. */
const SAFE_NAME = /^(?:AI_[A-Za-z]+|AbortError|TimeoutError|TypeError)$/;
/** `ECONNRESET`, `UND_ERR_SOCKET`. */
const SAFE_CODE = /^[A-Z][A-Z_]{2,39}$/;

const read = (value: unknown, key: string): unknown =>
  typeof value === "object" && value !== null
    ? Reflect.get(value, key)
    : undefined;

/**
 * What the log and the alert may keep of a failed AI call. The provider's
 * error holds the whole request (chat text and names), and its message can
 * quote it, so only the name, status and network code are copied.
 */
export const toSafeFailure = (error: unknown) => {
  // After retries, the last one says what went wrong.
  const last = read(error, "lastError") ?? error;
  const name = read(last, "name");
  const statusCode = read(last, "statusCode");
  const code = [last, read(last, "cause"), read(read(last, "cause"), "cause")]
    .map((item) => read(item, "code"))
    .find((item) => typeof item === "string" && SAFE_CODE.test(item));

  return Object.assign(new Error("AI provider call failed"), {
    ...(typeof name === "string" && SAFE_NAME.test(name) && { name }),
    ...(typeof statusCode === "number" && { statusCode }),
    ...(typeof code === "string" && { code }),
  });
};
