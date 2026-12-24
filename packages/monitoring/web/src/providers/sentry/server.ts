import { areaOfRoute } from "../../failure";
import { strategy as log } from "../log/server";
import { report } from "./report";

import type { FailureArea } from "../../failure";
import type { MonitoringProviderServerStrategy } from "../types";

const AREAS: readonly unknown[] = [
  "server",
  "sign-in",
  "email",
  "drafts",
  "payments",
] satisfies FailureArea[];

const isArea = (value: unknown): value is FailureArea => AREAS.includes(value);

// Errors always go to the server log. With `SENTRY_DSN` set, Sentry gets a
// copy without personal data (see ./scrub.ts).
export const strategy = {
  captureException: (exception, extra?: Record<string, unknown>) => {
    log.captureException(exception, extra);
    const route = typeof extra?.route === "string" ? extra.route : undefined;
    report(exception, {
      area: isArea(extra?.area) ? extra.area : areaOfRoute(route),
      route,
    });
  },
  reportFailure: report,
  initialize: () => {
    /* The client starts with the first failure */
  },
  onRequestError: (error, request, context) => {
    log.onRequestError(error, request);
    const route = context.routePath;
    report(error, { area: areaOfRoute(route), route });
  },
} satisfies MonitoringProviderServerStrategy;
