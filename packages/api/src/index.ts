import { Hono } from "hono";
import { logger as loggerMiddleware } from "hono/logger";

import { auth } from "@workspace/auth/server";
import { logger } from "@workspace/shared/logger";

import { originGuards } from "./lib/origins";
import { localize, delay } from "./middleware";
import { adminRouter } from "./modules/admin/router";
import { aiRouter } from "./modules/ai/router";
import { authRouter } from "./modules/auth/router";
import { billingRouter } from "./modules/billing/router";
import { organizationRouter } from "./modules/organization/router";
import { statusRouter } from "./modules/status/router";
import { userRouter } from "./modules/user/router";
import { waitlistRouter } from "./modules/waitlist/router";
import { yovloRouter } from "./modules/yovlo/router";
import { onError } from "./utils/on-error";

const appRouter = new Hono()
  .basePath("/api")
  .use(...originGuards(auth.options.trustedOrigins))
  .use(loggerMiddleware((...args) => logger.info(...args)))
  .use(delay)
  .use(localize)
  .route("/status", statusRouter)
  .route("/admin", adminRouter)
  .route("/ai", aiRouter)
  .route("/auth", authRouter)
  .route("/billing", billingRouter)
  .route("/organizations", organizationRouter)
  .route("/yovlo", yovloRouter)
  .route("/user", userRouter)
  .route("/waitlist", waitlistRouter)
  .onError(onError);

type AppRouter = typeof appRouter;

export type { AppRouter };
export { appRouter };
