import { createMiddleware } from "hono/factory";

import { HttpStatusCode } from "@workspace/shared/constants";
import { HttpException } from "@workspace/shared/utils";

import type { User } from "@workspace/auth";

/**
 * Simple in-memory sliding-window rate limiter, keyed by bucket + caller
 * identity. Adequate for a single Node process; swap the Map for Redis when
 * SWAY runs multi-instance (shortcut: in-memory only, upgrade at scale).
 */
const buckets = new Map<string, number[]>();

export const rateLimit = ({
  limit,
  windowMs,
  bucket,
  methods,
}: {
  limit: number;
  windowMs: number;
  bucket: string;
  /** Only count these HTTP methods; omit to count every method. */
  methods?: readonly string[];
}) =>
  createMiddleware<{
    Variables: { user?: User };
  }>(async (c, next) => {
    if (methods && !methods.includes(c.req.method)) {
      await next();
      return;
    }

    // Identity: the session user when available. There is no trustworthy
    // client identity otherwise — this app is served through `hono/vercel`,
    // which does not expose the socket address, and `x-forwarded-for` is
    // client-controlled unless a trusted proxy sets it. Unauthenticated
    // callers therefore share one bucket: abuse is still capped, but not
    // bypassable by forging a header. Every current sway route runs
    // `enforceAuth` first, so this fallback is a guard for future routes.
    const identity = c.var.user?.id ?? "anonymous";
    const key = `${bucket}:${identity}`;
    const now = Date.now();

    const timestamps = (buckets.get(key) ?? []).filter(
      (t) => now - t < windowMs,
    );

    if (timestamps.length >= limit) {
      const oldest = timestamps[0] ?? now;
      const retryAfterMs = windowMs - (now - oldest);

      throw new HttpException(HttpStatusCode.TOO_MANY_REQUESTS, {
        code: "sway.rateLimited",
        message: `Too many requests. Try again in ${Math.ceil(retryAfterMs / 1000)}s.`,
      });
    }

    timestamps.push(now);
    buckets.set(key, timestamps);

    // Evict keys whose entire window has expired once the map grows large.
    // Live keys are kept, so this bounds stale entries only; the sweep is
    // skipped while the map is small.
    if (buckets.size > 10_000) {
      for (const [k, ts] of buckets) {
        if (ts.every((t) => now - t >= windowMs)) {
          buckets.delete(k);
        }
      }
    }

    await next();
  });

/** Same sliding window, enforced directly for non-middleware call sites. */
export const enforceLimitByKey = (
  key: string,
  { limit, windowMs }: { limit: number; windowMs: number },
) => {
  const now = Date.now();
  const timestamps = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);

  if (timestamps.length >= limit) {
    const oldest = timestamps[0] ?? now;
    throw new HttpException(HttpStatusCode.TOO_MANY_REQUESTS, {
      code: "sway.rateLimited",
      message: `Too many requests. Try again in ${Math.ceil((windowMs - (now - oldest)) / 1000)}s.`,
    });
  }

  timestamps.push(now);
  buckets.set(key, timestamps);
};
