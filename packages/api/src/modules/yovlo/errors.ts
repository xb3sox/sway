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
