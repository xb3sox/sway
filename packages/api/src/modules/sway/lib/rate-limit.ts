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
}: {
  limit: number;
  windowMs: number;
  bucket: string;
}) =>
  createMiddleware<{
    Variables: { user?: User };
  }>(async (c, next) => {
    const identity =
      c.var.user?.id ??
      c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ??
      "anonymous";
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

    // Opportunistic cleanup so the map does not grow unbounded.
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
