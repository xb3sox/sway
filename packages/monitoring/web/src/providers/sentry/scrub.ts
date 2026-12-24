import type { FailureContext } from "../../failure";
import type { defaultStackParser, ErrorEvent, Exception } from "@sentry/nextjs";

type StackParser = typeof defaultStackParser;

const MAX_TEXT = 300;
const MAX_CAUSES = 4;

/** Database words whose quoted name is ours, not a person's. */
const QUOTED =
  /(\b(?:relation|column|table|constraint|type|function) )?("[^"]*(?:"|$)|`[^`]*(?:`|$)|“[^”]*(?:”|$))/g;

const RULES: [RegExp, string][] = [
  // Drizzle ends its message with every value of the failed query.
  [/\bparams:[\s\S]*$/i, "params: [removed]"],
  [/=\(.*\)/g, "=([removed])"],
  [/\b[a-z][\w+.-]*:\/\/\S+/gi, "[url]"],
  [/'[^']*'/g, "'[removed]'"],
  [/[^\s<>()",;:=]+(?:@|%40)[^\s<>()",;]+/gi, "[email]"],
  [/\b(Bearer|Basic)\s+\S+/gi, "$1 [removed]"],
  [/([\w.-]+)=[^\s;&]+/g, "$1=[removed]"],
  [/\b(?:sk|pk|rk|whsec)[-_]\S+/gi, "[token]"],
  // Ids, hashes and tokens: long, with letters and digits.
  [/(?=[\w./+*-]*\d)(?=[\w./+*-]*[a-z])[\w./+*-]{16,}/gi, "[id]"],
  [/(?:[\da-f]{0,4}:){2,}[\da-f]{0,4}/gi, "[ip]"],
  [/\+?\d[\d\s().-]{4,}\d/g, "[number]"],
];

/**
 * Free text from an error, without what may belong to a person: quoted
 * values, emails, links, tokens, ids, phone numbers and IP addresses.
 */
export const scrubText = (text: string) =>
  RULES.reduce(
    (result, [pattern, replacement]) => result.replace(pattern, replacement),
    text
      // Bounded first, so a huge message can't keep the server busy.
      .slice(0, 5_000)
      .replace(QUOTED, (_match, word: string | undefined, quoted: string) =>
        word && /^"[\w.]+"$/.test(quoted)
          ? `${word}${quoted}`
          : `${word ?? ""}"[removed]"`,
      ),
  )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_TEXT);

const read = (value: unknown, key: string): unknown =>
  typeof value === "object" && value !== null
    ? Reflect.get(value, key)
    : undefined;

/** The error and what caused it, outermost first. */
export const errorChain = (error: unknown) => {
  const chain: unknown[] = [];
  let current = error;

  while (
    current !== undefined &&
    current !== null &&
    chain.length < MAX_CAUSES &&
    !chain.includes(current)
  ) {
    chain.push(current);
    const errors = read(current, "errors");
    current =
      read(current, "cause") ??
      read(current, "lastError") ??
      (Array.isArray(errors) ? errors[0] : undefined);
  }

  return chain;
};

export const errorType = (error: unknown) => {
  const name = read(error, "name");
  if (!(error instanceof Error)) return "NonError";
  return typeof name === "string" && /^[A-Za-z_$][\w$.]{0,60}$/.test(name)
    ? name
    : "Error";
};

/** A machine code such as `42P01`, `ECONNREFUSED` or `auth:error.x`. */
export const errorCode = (error: unknown) => {
  const code = read(error, "code");
  return typeof code === "string" && /^[\w.:-]{2,60}$/.test(code)
    ? scrubText(code)
    : undefined;
};

const toValue = (error: unknown) => {
  const message = typeof error === "string" ? error : read(error, "message");
  // The AI SDK puts the prompt or the answer in its messages.
  const text = errorType(error).startsWith("AI_")
    ? "[text removed]"
    : scrubText(typeof message === "string" ? message : "");
  const code = errorCode(error);
  const status = read(error, "statusCode") ?? read(error, "status");
  const details = [
    code && `code ${code}`,
    typeof status === "number" && `status ${status}`,
  ].filter(Boolean);

  return [text, details.length && `(${details.join(", ")})`]
    .filter(Boolean)
    .join(" ");
};

/** `    at run (/app/job.js:1:2)`: a real place in a file, nothing else. */
const FRAME =
  /^ {4}at (?:.+ \()?(?:node:|file:\/\/|webpack|turbopack|\/|[A-Za-z]:[\\/])[^\n]*:\d+:\d+\)?$/;

/** Only the stack lines after the message: a message can look like a frame. */
const toFrameLines = (error: unknown) => {
  const stack = read(error, "stack");
  if (typeof stack !== "string") return "";

  const message = read(error, "message");
  const start =
    typeof message === "string" && message ? stack.indexOf(message) : -1;
  const rest = start < 0 ? stack : stack.slice(start + String(message).length);

  return rest
    .split("\n")
    .filter((line) => FRAME.test(line))
    .join("\n");
};

/** Path inside the project, without the machine's folders before it. */
const toFilename = (filename = "") => {
  const path = filename.replace(/\\/g, "/").replace(/[?#].*$/, "");
  return (
    /(?:^|\/)((?:node_modules|\.next|apps|packages)\/.*)$/.exec(path)?.[1] ??
    (path.startsWith("node:") ? path : path.slice(path.lastIndexOf("/") + 1))
  );
};

const allowException = ({ type, value, stacktrace }: Exception): Exception => ({
  type,
  value,
  ...(stacktrace?.frames?.length && {
    stacktrace: {
      frames: stacktrace.frames.map((frame) => ({
        filename: toFilename(frame.filename),
        function: frame.function && scrubText(frame.function),
        lineno: frame.lineno,
        colno: frame.colno,
        in_app: frame.in_app,
      })),
    },
  }),
});

/**
 * The last step before sending: a new event with known fields only, so
 * nothing the SDK adds (user, request, host name, breadcrumbs) gets through.
 */
export const allowEvent = (event: ErrorEvent): ErrorEvent => ({
  type: undefined,
  event_id: event.event_id,
  timestamp: event.timestamp,
  platform: "node",
  level: "error",
  release: event.release,
  environment: event.environment,
  fingerprint: event.fingerprint,
  tags: {
    area: event.tags?.area,
    ...(event.tags?.route ? { route: event.tags.route } : {}),
  },
  exception: { values: event.exception?.values?.map(allowException) },
});

/** Builds the event from the error; the error itself never reaches the SDK. */
export const toEvent = (
  error: unknown,
  { area, route }: FailureContext,
  parse: StackParser,
): ErrorEvent =>
  allowEvent({
    type: undefined,
    tags: { area, route },
    fingerprint: [
      "{{ default }}",
      area,
      route ?? "",
      errorCode(errorChain(error).at(-1)) ?? "",
    ],
    exception: {
      values: errorChain(error)
        .map((item) => ({
          type: errorType(item),
          value: toValue(item),
          stacktrace: { frames: parse(toFrameLines(item)) },
        }))
        // Sentry reads the cause first and the thrown error last.
        .reverse(),
    },
  });
