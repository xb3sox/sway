import { waitUntil } from "@vercel/functions";
import { randomUUID } from "node:crypto";

import { logger } from "@workspace/shared/logger";

import { env } from "./env.server";
import { allowEvent, errorChain, failureKey, toEvent } from "./event";

import type { FailureContext } from "../../failure";
import type { ErrorEvent, NodeClient } from "@sentry/nextjs";

const TIMEOUT_MS = 2_000;
const MINUTE = 60_000;
const REPEAT_MS = 10 * MINUTE;
const MAX_KEYS = 500;

/** Per server instance, whatever fails: the monthly plan must last. */
const LIMITS = [
  { window: 60 * MINUTE, max: 20 },
  { window: 24 * 60 * MINUTE, max: 150 },
];

interface Slot {
  key: string;
  at: number;
  /** The last event before a limit: later failures may be missing. */
  isLast: boolean;
}

interface State {
  client?: Promise<NodeClient>;
  seen: WeakSet<object>;
  latest: Map<string, Slot>;
  slots: Set<Slot>;
}

// Next.js bundles this file more than once (instrumentation, routes): the
// copies share one client and one memory of what was reported.
const store: typeof globalThis & { [key: symbol]: State | undefined } =
  globalThis;
const KEY = Symbol.for("yovlo.monitoring");
const getState = () =>
  (store[KEY] ??= {
    seen: new WeakSet(),
    latest: new Map(),
    slots: new Set(),
  });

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

type Outcome = "delivered" | "refused" | "unknown";

/** Hands the event over and says whether Sentry took it. */
const deliver = (client: NodeClient, event: ErrorEvent) =>
  new Promise<Outcome>((resolve) => {
    const finish = (outcome: Outcome) => {
      clearTimeout(timer);
      stop();
      resolve(outcome);
    };
    const timer = setTimeout(() => finish("unknown"), TIMEOUT_MS);
    const stop = client.on("afterSendEvent", (sent, { statusCode = 0 }) => {
      if (sent.event_id === event.event_id) {
        finish(statusCode >= 200 && statusCode < 300 ? "delivered" : "refused");
      }
    });
    client.captureEvent(event);
  });

/**
 * Lets the next failure of this kind through. An unanswered report may have
 * arrived, so it still counts towards the limits.
 */
const release = (slot: Slot, outcome: Outcome) => {
  const { latest, slots } = getState();
  if (outcome === "refused") slots.delete(slot);
  if (latest.get(slot.key) === slot) latest.delete(slot.key);
};

const send = async (
  dsn: string,
  error: unknown,
  context: FailureContext,
  slot: Slot,
) => {
  let outcome: Outcome = "refused";

  try {
    const { defaultStackParser } = await import("@sentry/nextjs");
    const client = await (getState().client ??= createClient(dsn));
    const event = toEvent(error, context, defaultStackParser);

    outcome = await deliver(client, {
      ...event,
      event_id: randomUUID().replaceAll("-", ""),
      tags: { ...event.tags, ...(slot.isLast ? { limit: "reached" } : {}) },
    });
    if (outcome === "delivered") return;
  } catch {
    // Reported below: a broken report must stay a line in the log.
  }

  release(slot, outcome);
  logger.warn("[monitoring] could not report a failure");
};

/** False when this error, or one it wraps, was already reported. */
const isNew = (error: unknown) => {
  const { seen } = getState();
  const objects = errorChain(error).filter(
    (item): item is object => typeof item === "object" && item !== null,
  );
  const wasSeen = objects.some((item) => seen.has(item));
  for (const item of objects) seen.add(item);
  return !wasSeen;
};

/** A place for this failure, unless its kind was just sent or a limit is hit. */
const reserve = (key: string) => {
  const { latest, slots } = getState();
  const now = Date.now();
  const previous = latest.get(key);
  if (previous && now - previous.at < REPEAT_MS) return null;

  const left = LIMITS.map(({ window, max }) => {
    const used = [...slots].filter(({ at }) => now - at < window).length;
    return max - used;
  });
  if (left.some((count) => count <= 0)) return null;

  const slot = { key, at: now, isLast: left.includes(1) };
  const longest = LIMITS.at(-1)?.window ?? 0;
  for (const old of slots) if (now - old.at >= longest) slots.delete(old);
  slots.add(slot);

  // Oldest first: a map keeps the order in which keys were added.
  latest.delete(key);
  for (const oldest of latest.keys()) {
    if (latest.size < MAX_KEYS) break;
    latest.delete(oldest);
  }
  latest.set(key, slot);
  return slot;
};

/** Sends after the answer, and never throws: a report can't break a request. */
export const report = (error: unknown, context: FailureContext) => {
  const dsn = env.SENTRY_DSN;
  if (!dsn) return;

  try {
    if (!isNew(error)) return;
    const slot = reserve(failureKey(error, context));
    if (slot) waitUntil(send(dsn, error, context, slot));
  } catch {
    logger.warn("[monitoring] could not report a failure");
  }
};
