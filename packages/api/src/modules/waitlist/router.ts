import { Hono } from "hono";
import { createMiddleware } from "hono/factory";

import { HttpStatusCode } from "@workspace/shared/constants";
import { logger } from "@workspace/shared/logger";
import { HttpException } from "@workspace/shared/utils";

import { validate } from "../../middleware";
import { waitlistSchema } from "../../schema";
import { isMissingTable } from "../sway/errors";
import { addToWaitlist, admitWaitlistAttempt } from "./queries";

import type { Context } from "hono";

/**
 * One client per IPv4 address or IPv6 /64 (a single host usually holds a
 * whole /64, so per-address keys would let it dodge the limit).
 */
export const clientBucket = (ip: string) =>
  ip.includes(":") ? expandIpv6(ip).slice(0, 4).join(":") + "::/64" : ip;

/** Full eight groups of an IPv6 address ("::" expanded, zone dropped). */
const expandIpv6 = (ip: string) => {
  const [head = "", tail] = ip.toLowerCase().split("%")[0]!.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const fill =
    tail === undefined ? [] : Array(8 - left.length - right.length).fill("0");
  return [...left, ...fill, ...right].map((group) =>
    group.replace(/^0+(?=.)/, ""),
  );
};

/** The client's IP as the platform proxy reports it, hashed: never stored raw. */
const clientKey = async (c: Context) => {
  const ip =
    c.req.header("x-real-ip") ??
    c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`waitlist:${clientBucket(ip)}`),
  );
  return Buffer.from(digest).toString("hex");
};

/** Every request counts, valid or not; fails closed without the table. */
const enforceWaitlistLimit = createMiddleware(async (c, next) => {
  let admitted: boolean;
  try {
    admitted = await admitWaitlistAttempt(await clientKey(c));
  } catch (error) {
    if (!isMissingTable(error)) throw error;
    logger.error("[waitlist] tables missing: run db:migrate", error);
    throw new HttpException(HttpStatusCode.SERVICE_UNAVAILABLE, {
      code: "error.general",
    });
  }
  if (!admitted) {
    throw new HttpException(HttpStatusCode.TOO_MANY_REQUESTS, {
      code: "error.general",
    });
  }
  await next();
});

export const waitlistRouter = new Hono()
  /** Public signup. Answers the same whether or not the email was new. */
  .post(
    "/",
    enforceWaitlistLimit,
    validate("json", waitlistSchema),
    async (c) => {
      await addToWaitlist(c.req.valid("json").email);
      return c.json({ ok: true });
    },
  );
