import { waitUntil } from "@vercel/functions";

import { logger } from "@workspace/shared/logger";

import { env } from "./env.server";
import { errorChain, errorCode, errorType, toEvent, allowEvent } from "./scrub";

import type { FailureContext } from "../../failure";
import type { NodeClient } from "@sentry/nextjs";

const FLUSH_TIMEOUT_MS = 2_000;
const REPEAT_MS = 15 * 60_000;
const MAX_KEYS = 500;

interface State {
  client?: Promise<Pick<NodeClient, "captureEvent" | "flush">>;
  seen: WeakSet<object>;
  sentAt: Map<string, number>;
}

// Next.js bundles this file more than once (instrumentation, routes): the
// copies share one client and one memory of what was reported.
const store: typeof globalThis & { [key: symbol]: State | undefined } =
  globalThis;
const KEY = Symbol.for("yovlo.monitoring");
const getState = () =>
  (store[KEY] ??= { seen: new WeakSet(), sentAt: new Map() });

/**
 * A client of its own instead of `Sentry.init`: no global handlers, tracing,
 * breadcrumbs or request data. Loaded on the first failure only.
 */
const createClient = async (dsn: string) => {
  const Sentry = await import("@sentry/nextjs");
  const client = new Sentry.NodeClient({
    dsn,
    environment: env.SENTRY_ENVIRONMENT ?? env.VERCEL_ENV ?? "development",
    release: env.VERCEL_GIT_COMMIT_SHA,
    transport: Sentry.makeNodeTransport,
    stackParser: Sentry.defaultStackParser,
    integrations: [],
    sendDefaultPii: false,
    sendClientReports: false,
    includeServerName: false,
    beforeSend: allowEvent,
  });
  client.init();
  return client;
};

const send = async (dsn: string, error: unknown, context: FailureContext) => {
  try {
    const state = getState();
    const { defaultStackParser } = await import("@sentry/nextjs");
    const client = await (state.client ??= createClient(dsn));

    client.captureEvent(toEvent(error, context, defaultStackParser));
    if (!(await client.flush(FLUSH_TIMEOUT_MS))) {
      logger.warn("[monitoring] Sentry did not answer in time");
    }
  } catch {
    logger.warn("[monitoring] could not report a failure");
  }
};

/**
 * False when this error, or one it wraps, was already reported, or when the
 * same kind of failure was reported in the last 15 minutes: a public route must
 * not be able to use up the monthly event quota.
 */
const claim = (error: unknown, { area, route }: FailureContext) => {
  const { seen, sentAt } = getState();
  const chain = errorChain(error);
  const objects = chain.filter(
    (item): item is object => typeof item === "object" && item !== null,
  );
  const isSeen = objects.some((item) => seen.has(item));
  for (const item of objects) seen.add(item);
  if (isSeen) return false;

  const root = chain.at(-1);
  const key = [area, route, errorType(root), errorCode(root)].join("|");
  const now = Date.now();
  if (now - (sentAt.get(key) ?? -REPEAT_MS) < REPEAT_MS) return false;

  if (sentAt.size >= MAX_KEYS) sentAt.clear();
  sentAt.set(key, now);
  return true;
};

/** Sends after the answer, and never throws: a report can't break a request. */
export const report = (error: unknown, context: FailureContext) => {
  const dsn = env.SENTRY_DSN;
  if (!dsn) return;

  try {
    if (!claim(error, context)) return;
    waitUntil(send(dsn, error, context));
  } catch {
    logger.warn("[monitoring] could not report a failure");
  }
};
