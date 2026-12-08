import { Hono } from "hono";

import { HttpStatusCode } from "@workspace/shared/constants";
import { logger } from "@workspace/shared/logger";
import { HttpException } from "@workspace/shared/utils";

import { validate } from "../../middleware";
import { joinWaitlistSchema } from "../../schema";
import { isMissingTable } from "../sway/errors";
import { addToWaitlist, admitWaitlistAttempt } from "./queries";

import type { Context } from "hono";

export const waitlistRouter = new Hono()
  /**
   * Public signup, rate limited per client address. Same answer whether the
   * email is new or already listed, and the email is never echoed back.
   */
  .post("/", validate("json", joinWaitlistSchema), async (c) => {
    const { email } = c.req.valid("json");
    let admitted: boolean;
    try {
      admitted = await admitWaitlistAttempt(
        await hashKey(rateLimitSubject(clientAddress(c))),
      );
      if (admitted) await addToWaitlist(email);
    } catch (error) {
      // Deployed before the waitlist migration: say so, not a bare 500.
      if (!isMissingTable(error)) throw error;
      logger.error("[waitlist] table missing: run db:migrate", error);
      throw new HttpException(HttpStatusCode.SERVICE_UNAVAILABLE, {
        code: "error.general",
      });
    }
    if (!admitted) {
      throw new HttpException(HttpStatusCode.TOO_MANY_REQUESTS, {
        code: "error.general",
      });
    }
    return c.json({ ok: true });
  });

/** The client address the platform's proxy reports (first hop). */
const clientAddress = (c: Context) =>
  c.req.header("x-real-ip")?.trim() ||
  c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ||
  "unknown";

/**
 * Who one rate-limit bucket belongs to: an IPv4 address, or an IPv6 /64
 * (one client usually holds a whole /64, so per-address keys are free to
 * rotate). IPv4-mapped IPv6 counts as its IPv4 address.
 */
const rateLimitSubject = (address: string) => {
  const value = address.toLowerCase().replace(/%.*$/, "");
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(value);
  if (mapped?.[1]) return mapped[1];
  if (!value.includes(":")) return value;
  const [head = "", tail = ""] = value.split("::");
  const headGroups = head ? head.split(":") : [];
  const tailGroups = tail ? tail.split(":") : [];
  const groups = value.includes("::")
    ? [
        ...headGroups,
        ...Array<string>(
          Math.max(0, 8 - headGroups.length - tailGroups.length),
        ).fill("0"),
        ...tailGroups,
      ]
    : headGroups;
  return `${groups
    .slice(0, 4)
    .map((group) => Number.parseInt(group || "0", 16).toString(16))
    .join(":")}::/64`;
};

/** SHA-256 hex: the rate limit keys on this, never the raw address. */
const hashKey = async (value: string) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
    ),
    (byte) => byte.toString(16).padStart(2, "0"),
  ).join("");
