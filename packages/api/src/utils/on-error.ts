import { HTTPException } from "hono/http-exception";
import { routePath } from "hono/route";

import { isKey } from "@workspace/i18n";
import { getTranslation } from "@workspace/i18n/server";
import { captureException } from "@workspace/monitoring-web/server";
import { HttpStatusCode } from "@workspace/shared/constants";
import { logger } from "@workspace/shared/logger";
import { HttpException, getStatusCode, redact } from "@workspace/shared/utils";

import type { Context } from "hono";

/** Refused on purpose: not from the provider, or an event we don't use. */
const IGNORED = new Set<string | undefined>([
  "billing:error.webhook.signatureNotFound",
  "billing:error.webhook.unauthorized",
  "billing:error.webhook.invalidEvent",
]);

/** No emails left today: a limit of ours, not a failure. */
const EMAIL_LIMIT = "auth:error.emailLimitReached";

const WEBHOOK = "/api/billing/webhook/";

/** The endpoint's pattern: the path itself can hold ids and tokens. */
const getRoute = (c?: Context) => {
  try {
    return c && routePath(c, -1);
  } catch {
    return undefined;
  }
};

/** Answers we chose to give: not found, not allowed, malformed input. */
const isDeliberate = (e: unknown) =>
  e instanceof HttpException ||
  e instanceof HTTPException ||
  (e instanceof Error && e.name === "APIError");

/**
 * Should the owner hear about it? Every 5xx, and two failures that look like
 * the caller's fault: an error of a service we call (its 401 means our key is
 * wrong), and a signed payment event we refused.
 */
const isFailure = (e: unknown, status: number, route = "") => {
  // The owner has an alert of its own for these, once a day.
  if (e instanceof HttpException && e.code === EMAIL_LIMIT) return false;
  if (status >= HttpStatusCode.INTERNAL_SERVER_ERROR || !isDeliberate(e)) {
    return true;
  }

  return (
    route.startsWith(WEBHOOK) &&
    e instanceof HttpException &&
    !IGNORED.has(e.code) &&
    // A cause means the event was real, so our secret is wrong.
    (e.code !== "billing:error.webhook.signatureInvalid" || !!e.cause)
  );
};

export const onError = async (
  e: unknown,
  c?: Context<{
    Variables: { locale: string };
  }>,
) => {
  const { t, i18n } = await getTranslation({
    locale: c?.var.locale,
    request: c?.req.raw,
  });

  const status = getStatusCode(e);
  const details = {
    status,
    headers: {
      "Content-Type": "application/json",
    },
  };

  const timestamp = new Date().toISOString();
  const path = c?.req.raw.url ? new URL(c.req.raw.url).pathname : "/api";

  const route = getRoute(c);

  if (isFailure(e, status, route)) {
    captureException(e, { path, status, timestamp, route });
  }

  if (e instanceof HttpException) {
    logger.error(e.code, e.message);
    return new Response(
      JSON.stringify({
        code: e.code,
        message: e.message
          ? e.message
          : e.code && isKey(e.code, i18n)
            ? t(e.code)
            : ((e.message || e.code) ?? t("common:error.general")),
        status,
        timestamp,
        path,
      }),
      details,
    );
  }

  logger.error(redact(e));
  return new Response(
    JSON.stringify({
      code: "common:error.general",
      message: t("common:error.general"),
      status,
      path,
    }),
    details,
  );
};
