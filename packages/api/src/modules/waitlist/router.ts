import { Hono } from "hono";
import { createMiddleware } from "hono/factory";

import { isLocale } from "@workspace/i18n/config";
import { getLocaleFromRequest } from "@workspace/i18n/server";
import { HttpStatusCode } from "@workspace/shared/constants";
import { logger } from "@workspace/shared/logger";
import { HttpException } from "@workspace/shared/utils";

import { validate } from "../../middleware";
import { unsubscribeSchema, waitlistSchema } from "../../schema";
import { isMissingTable } from "../yovlo/errors";
import { clientKey } from "./client";
import {
  addToWaitlist,
  admitWaitlistAttempt,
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
   * A link opened or scanned: never deletes, only shows the page with the
   * button.
   */
  .get("/unsubscribe", validate("query", unsubscribeSchema), (c) =>
    c.redirect(`/waitlist/unsubscribe?token=${c.req.valid("query").token}`),
  )
  /**
   * The page's button and mail providers' one-click (RFC 8058). The token is
   * the permission; no IP limit, as providers share addresses. Answers the
   * same whether or not an entry matched.
   */
  .post("/unsubscribe", validate("query", unsubscribeSchema), async (c) => {
    await removeFromWaitlist(c.req.valid("query").token);
    return c.json({ ok: true });
  });
