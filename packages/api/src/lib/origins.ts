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
    matchesPattern(origin, trusted),
  );

/**
 * Mail providers post here with no Origin and no cookies (RFC 8058 one-click);
 * the token in the URL is the permission, so there is no session to forge.
 */
const TOKEN_ONLY_PATH = "/api/waitlist/unsubscribe";

/**
 * CSRF + CORS for `/api`: only origins the app trusts (Better Auth config +
 * the deployment origin). Wildcard + credentials is both insecure and
 * rejected by browsers for credentialed requests.
 */
export const originGuards = (trustedOrigins: readonly string[]) =>
  [
    some(
      (c: Context) =>
        !!c.req.header("x-client-platform")?.startsWith(Platform.MOBILE) ||
        c.req.path === TOKEN_ONLY_PATH,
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
