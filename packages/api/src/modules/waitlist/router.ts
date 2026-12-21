import { Hono } from "hono";
import { createMiddleware } from "hono/factory";

import { HttpStatusCode } from "@workspace/shared/constants";
import { logger } from "@workspace/shared/logger";
import { HttpException } from "@workspace/shared/utils";

import { validate } from "../../middleware";
import { waitlistSchema } from "../../schema";
import { isMissingTable } from "../yovlo/errors";
import { clientKey } from "./client";
import { addToWaitlist, admitWaitlistAttempt } from "./queries";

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
      await addToWaitlist(c.req.valid("json").email);
      return c.json({ ok: true });
    },
  );
