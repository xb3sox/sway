import { Hono } from "hono";

import { auth } from "@workspace/auth/server";

import { originGuards } from "./lib/origins";
import { localize, delay } from "./middleware";
import { adminRouter } from "./modules/admin/router";
import { authRouter } from "./modules/auth/router";
import { billingRouter } from "./modules/billing/router";
import { organizationRouter } from "./modules/organization/router";
import { statusRouter } from "./modules/status/router";
import { userRouter } from "./modules/user/router";
import { waitlistRouter } from "./modules/waitlist/router";
import { yovloRouter } from "./modules/yovlo/router";
import { onError } from "./utils/on-error";
import { requestLog } from "./utils/request-log";

const appRouter = new Hono()
  .basePath("/api")
  .use(...originGuards(auth.options.trustedOrigins))
  .use(requestLog)
  .use(delay)
  .use(localize)
  .route("/status", statusRouter)
  .route("/admin", adminRouter)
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
