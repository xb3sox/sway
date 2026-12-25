import { Hono } from "hono";
import { createMiddleware } from "hono/factory";

import { isLocale } from "@workspace/i18n/config";
import { getLocaleFromRequest } from "@workspace/i18n/server";
import { HttpStatusCode } from "@workspace/shared/constants";
import { logger } from "@workspace/shared/logger";
import { HttpException } from "@workspace/shared/utils";

import { env } from "../../env";
import { validate } from "../../middleware";
import { unsubscribeSchema, waitlistSchema } from "../../schema";
import { isMissingTable } from "../yovlo/errors";
import { clientKey } from "./client";
import { isCronRequest } from "./cron";
import {
  addToWaitlist,
  admitWaitlistAttempt,
  deleteExpiredAttempts,
  deleteExpiredWaitlist,
  removeFromWaitlist,
} from "./queries";

export { clientBucket } from "./client";

/** Every request counts, valid or not; fails closed without the table. */
const enforceWaitlistLimit = createMiddleware(async (c, next) => {
  let admitted: boolean;
  try {
    admitted = await admitWaitlistAttempt(
      await clientKey("waitlist", c.req.raw.headers),
    );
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
      const { email, locale } = c.req.valid("json");
      const requested = getLocaleFromRequest(c.req.raw);
      await addToWaitlist(
        email,
        locale ?? (isLocale(requested) ? requested : null),
      );
      return c.json({ ok: true });
    },
  )
  /**
   * The page's button. The token is the permission, and travels in the body:
   * the request log prints URLs. Answers the same whether or not an entry
   * matched.
   */
  .post("/unsubscribe", validate("json", unsubscribeSchema), async (c) => {
    await removeFromWaitlist(c.req.valid("json").token);
    return c.json({ ok: true });
  })
  /** Daily retention, called by the host's scheduler (vercel.json). */
  .get("/cleanup", async (c) => {
    if (!isCronRequest(c.req.header("authorization"), env.CRON_SECRET)) {
      throw new HttpException(HttpStatusCode.UNAUTHORIZED, {
        code: "error.general",
      });
    }
    await Promise.all([deleteExpiredWaitlist(), deleteExpiredAttempts()]);
    return c.json({ ok: true });
  });
