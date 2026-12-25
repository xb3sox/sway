import { AREAS, CODES, SERVICES, STATUSES, TYPES } from "./known";

import type { FailureContext } from "../../failure";
import type { defaultStackParser, ErrorEvent, Exception } from "@sentry/nextjs";

type StackParser = typeof defaultStackParser;

const MAX_CAUSES = 4;

const read = (value: unknown, key: string): unknown =>
  (typeof value === "object" && value !== null) || typeof value === "function"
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

/** A known name, else the class: both come from code, never from data. */
const toType = (error: unknown) => {
  if (!(error instanceof Error)) return "NonError";
  const name = read(error, "name");
  if (typeof name === "string" && TYPES.has(name)) return name;

  const className = read(
    read(Reflect.getPrototypeOf(error), "constructor"),
    "name",
  );
  // Builds shorten class names to a letter or two.
  return typeof className === "string" && /^[A-Z]\w{3,40}$/.test(className)
    ? className
    : "Error";
};

const toCode = (error: unknown) => {
  const code = read(error, "code");
  if (typeof code !== "string") return undefined;
  return Object.hasOwn(CODES, code) ? code : "other";
};

const toStatus = (error: unknown) => {
  const status = read(error, "statusCode") ?? read(error, "status");
  if (typeof status !== "number") return undefined;
  if (STATUSES.has(status)) return String(status);
  if (status >= 500 && status <= 599) return "5xx";
  return status >= 400 && status <= 499 ? "4xx" : undefined;
};

/** Everything an alert may say about an error, from fixed lists only. */
const toFacts = (error: unknown) => ({
  type: toType(error),
  code: toCode(error),
  status: toStatus(error),
});

type Facts = ReturnType<typeof toFacts>;

const explain = ({ type, code, status }: Facts) =>
  (code && code !== "other" ? CODES[code] : undefined) ??
  SERVICES.find(([prefix]) => type.startsWith(prefix))?.[1][status ?? ""];

const toValue = (facts: Facts, fallback: string) => {
  const details = [
    facts.code && `code ${facts.code}`,
    facts.status && `status ${facts.status}`,
  ].filter(Boolean);

  return [
    explain(facts) ?? fallback,
    details.length && `(${details.join(", ")})`,
  ]
    .filter(Boolean)
    .join(" ");
};

/** What makes two failures the same: only values from fixed lists. */
export const failureKey = (
  error: unknown,
  { area, route, code }: FailureContext,
) => {
  // The deepest cause says most.
  const facts = errorChain(error).map(toFacts).reverse();
  return [
    area,
    route,
    facts[0]?.type,
    code ?? facts.find((item) => item.code)?.code,
    facts.find((item) => item.status)?.status,
  ].join("|");
};

/** `    at run (/app/job.js:1:2)`: a place in a file, nothing else. */
const FRAME =
  /^ {4}at (?:.+ \()?(?:node:|file:\/\/|webpack|turbopack|\/|[A-Za-z]:[\\/])[^\n]*:\d+:\d+\)?$/;

/**
 * The stack without the message, which can look like a frame. If the message
 * can't be told apart, there are no frames.
 */
const toFrameLines = (error: unknown) => {
  const stack = read(error, "stack");
  const message = read(error, "message");
  if (typeof stack !== "string" || typeof message !== "string") return "";

  const start = message ? stack.indexOf(message) : stack.search(/\n|$/);
  const rest = stack.slice(start + message.length);
  const header = stack.slice(0, Math.max(start, 0));
  if (start < 0 || !/^[\w$.]*(?: \[\w+\])?(?:: )?$/.test(header)) return "";
  if (!rest.startsWith("\n    at ")) return "";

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
        function: frame.function,
        lineno: frame.lineno,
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
    ...(event.tags?.limit ? { limit: "reached" } : {}),
  },
  exception: { values: event.exception?.values?.map(allowException) },
});

/**
 * Builds the event from fixed texts. The error's own message is never read
 * into it, and the error itself never reaches the SDK.
 */
export const toEvent = (
  error: unknown,
  context: FailureContext,
  parse: StackParser,
): ErrorEvent => {
  const { area, route, code } = context;

  return allowEvent({
    type: undefined,
    tags: { area, route },
    fingerprint: ["{{ default }}", failureKey(error, context)],
    exception: {
      values: errorChain(error)
        .map((item, index) => {
          const facts = toFacts(item);
          return {
            type: facts.type,
            value:
              index === 0
                ? toValue({ ...facts, code: code ?? facts.code }, AREAS[area])
                : toValue(facts, "Caused by"),
            stacktrace: { frames: parse(toFrameLines(item)) },
          };
        })
        // Sentry reads the cause first and the thrown error last.
        .reverse(),
    },
  });
};
