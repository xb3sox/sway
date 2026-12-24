import { some } from "hono/combine";
import { cors } from "hono/cors";
import { csrf } from "hono/csrf";

import { Platform } from "@workspace/shared/constants";
import { matchesPattern } from "@workspace/shared/utils";

import type { Context } from "hono";

const isAllowedOrigin = (
  origin: string,
  c: Context,
  trustedOrigins: readonly string[],
) =>
  [...trustedOrigins, new URL(c.req.url).origin].some((trusted) =>
    // `matchesPattern` compares custom schemes by prefix; an extension must be
    // exactly the one we listed.
    trusted.startsWith("chrome-extension:")
      ? origin === trusted
      : matchesPattern(origin, trusted),
  );

/**
 * CSRF + CORS for `/api`: only origins the app trusts (Better Auth config +
 * the deployment origin). Wildcard + credentials is both insecure and
 * rejected by browsers for credentialed requests.
 */
export const originGuards = (trustedOrigins: readonly string[]) =>
  [
    some(
      (c: Context) =>
        !!c.req.header("x-client-platform")?.startsWith(Platform.MOBILE),
      csrf({
        origin: (origin, c) => isAllowedOrigin(origin, c, trustedOrigins),
      }),
    ),
    cors({
      origin: (origin, c) =>
        origin && isAllowedOrigin(origin, c, trustedOrigins)
          ? origin
          : undefined,
      allowHeaders: ["Content-Type", "Authorization", "x-client-platform"],
      maxAge: 3600,
      credentials: true,
    }),
  ] as const;
