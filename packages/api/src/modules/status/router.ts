import { Hono } from "hono";

import { reportFailure } from "@workspace/monitoring-web/server";
import { HttpStatusCode } from "@workspace/shared/constants";
import { logger } from "@workspace/shared/logger";

import { pingDatabase } from "./queries";

/**
 * Public health check: a plain up/down only. Process, host and route details
 * stay private (the old public metrics dashboard leaked them, see #159).
 */
export const statusRouter = new Hono().get("/", async (c) => {
  try {
    await pingDatabase();
    return c.json({ status: "ok" as const });
  } catch (error) {
    logger.error("[status] database ping failed", error);
    reportFailure(error, { area: "server", route: "/api/status" });
    return c.json(
      { status: "down" as const },
      HttpStatusCode.SERVICE_UNAVAILABLE,
    );
  }
});
