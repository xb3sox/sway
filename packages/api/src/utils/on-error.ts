import { isKey } from "@workspace/i18n";
import { getTranslation } from "@workspace/i18n/server";
import { captureException } from "@workspace/monitoring-web/server";
import { HttpStatusCode } from "@workspace/shared/constants";
import { logger } from "@workspace/shared/logger";
import { HttpException, getStatusCode } from "@workspace/shared/utils";

import type { Context } from "hono";

// DrizzleQueryError embeds the SQL statement AND every bound parameter in its
// message. Logging or shipping it verbatim leaks message/profile content to
// server logs and Sentry on any DB failure.
const DB_ERROR_NAMES = new Set(["DrizzleQueryError", "PostgresError"]);

const redactDbError = (error: unknown): unknown => {
  if (typeof error !== "object" || error === null || !("name" in error)) {
    return error;
  }

  const name = String(error.name);
  if (!DB_ERROR_NAMES.has(name)) {
    return error;
  }

  const code = "code" in error ? String(error.code) : undefined;
  const redacted = new Error(
    `Database error (${name}${code ? `, ${code}` : ""})`,
  );
  redacted.name = name;
  return redacted;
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
  const safeError = redactDbError(e);

  if (status >= HttpStatusCode.INTERNAL_SERVER_ERROR) {
    captureException(safeError, { path, status, timestamp });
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

  logger.error(safeError);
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
