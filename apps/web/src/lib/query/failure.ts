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

/**
 * Why a request failed: a translation key, and the words to use when that key
 * is not one of ours. Every failed request becomes text here.
 */
export const describeFailure = (
  error: unknown,
): { key: string; message?: string } => {
  // What `fetch` throws, in every browser, when no answer came back.
  if (error instanceof TypeError) return { key: "common:error.offline" };

  const {
    status = 0,
    code = "common:error.general",
    message,
  } = getFailure(error);
  if (status === 429) return { key: "common:error.tooMany" };
  if (status >= 500 && code === "common:error.general") {
    return { key: "common:error.server" };
  }
  return message ? { key: code, message } : { key: code };
};
