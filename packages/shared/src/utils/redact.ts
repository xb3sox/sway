/**
 * Whoever sends a request chooses much of this text. So it is cut before any
 * expression runs, and none of them may look at one character twice: no two
 * open-ended parts that match the same characters.
 */
const MAX_TEXT = 10_000;
const MAX_CAUSES = 4;
const MAX_FRAMES = 30;
const MAX_FRAME = 500;
const MAX_DEPTH = 4;
const MAX_ITEMS = 100;

const QUERY = /\?\S*/g;
const RESET_TOKEN = /(\/reset-password\/)[^/\s?#]+/gi;
/** Our own mark has no "params:", so cleaning twice keeps what follows it. */
const QUERY_VALUES = /\bparams:.*/gs;
/** Between the words of a text. An email address is one word. */
const BREAK = /[\s<>"'()=,;:/?]/;
const WORD = /[^\s<>"'()=,;:/?]+/g;
const EMAIL = /[^@](?:@|%40)./i;

/** Without the last word, which can be half an address. */
const cut = (text: string) => {
  if (text.length <= MAX_TEXT) return text;
  let end = MAX_TEXT;
  while (end > 0 && !BREAK.test(text.charAt(end - 1))) end--;
  return `${text.slice(0, end)}<cut>`;
};

const redactText = (text: string) =>
  cut(text)
    .replace(QUERY_VALUES, "<values hidden>")
    .replace(QUERY, "")
    .replace(RESET_TOKEN, "$1<token>")
    .replace(WORD, (word) => (EMAIL.test(word) ? "<email>" : word));

/** The places in our code, never a line of the message that looks like one. */
const toFrames = ({ stack = "", message }: Error) => {
  const start = stack.indexOf(message);
  if (start < 0) return [];

  return stack
    .slice(start + message.length)
    .split("\n", MAX_FRAMES)
    .filter(
      (line) => line.length <= MAX_FRAME && /^\s+at .+:\d+:\d+\)?$/.test(line),
    );
};

const redactError = (error: Error, depth = 0): string => {
  const code =
    "code" in error &&
    (typeof error.code === "string" || typeof error.code === "number")
      ? ` [${redactText(`${error.code}`)}]`
      : "";
  const cause = "cause" in error ? error.cause : undefined;

  return [
    `${redactText(error.name)}${code}: ${redactText(error.message)}`,
    ...toFrames(error),
    ...(cause === undefined || depth >= MAX_CAUSES
      ? []
      : [`Cause: ${toText(cause, depth + 1)}`]),
  ].join("\n");
};

const toText = (value: unknown, depth = 0) =>
  value instanceof Error
    ? redactError(value, depth)
    : typeof value === "string"
      ? redactText(value)
      : typeof value;

const redactValue = (value: unknown, depth = 0): unknown => {
  if (typeof value === "string" || value instanceof Error) return toText(value);
  if (typeof value !== "object" || value === null || value instanceof Date) {
    return value;
  }
  if (value instanceof URL) return toText(value.href);
  if (depth >= MAX_DEPTH) return "<more>";
  if (Array.isArray(value)) {
    return value
      .slice(0, MAX_ITEMS)
      .map((item) => redactValue(item, depth + 1));
  }
  return Object.fromEntries(
    Object.entries(value)
      .slice(0, MAX_ITEMS)
      .map(([key, item]) => [redactText(key), redactValue(item, depth + 1)]),
  );
};

/**
 * A value for the log: addresses without their query, and no reset token,
 * email address or database value. Never throws.
 */
export function redact(value: string | Error): string;
export function redact(value: unknown): unknown;
export function redact(value: unknown) {
  try {
    return redactValue(value);
  } catch {
    return "Unreadable error";
  }
}
