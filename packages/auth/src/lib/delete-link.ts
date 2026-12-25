import { getSessionFromCtx, isAPIError } from "better-auth/api";
import { deleteSessionCookie, parseCookies } from "better-auth/cookies";

import { getLinkProblemPath, LinkKind, LinkReason } from "./link";
import { isPageVisit } from "./link-answer";

import type { HookContext } from "../hooks/types";
import type { AuthContext, GenericEndpointContext } from "better-auth";

const COOKIE = "delete_account";
/** Long enough to find a password, too short to be forgotten in a browser. */
const COOKIE_MAX_AGE = 15 * 60;

/** Whose account a delete link belongs to, without using the link up. */
const getOwnerId = async (
  { internalAdapter }: Pick<AuthContext, "internalAdapter">,
  token: string,
) => {
  const link = await internalAdapter.findVerificationValue(
    `delete-account-${token}`,
  );
  return link && link.expiresAt > new Date() ? link.value : null;
};

const getToken = ({ path, query, body }: GenericEndpointContext) => {
  const token: unknown =
    path === "/delete-user/callback"
      ? query?.token
      : path === "/delete-user"
        ? body?.token
        : null;
  return typeof token === "string" && token ? token : null;
};

/**
 * Better Auth deletes only when the link's owner is signed in: otherwise it
 * answers with JSON, and someone else's visit uses the link up. So first ask
 * for the right account; the token waits in an httpOnly cookie.
 *
 * An account that must stay for now is refused here too, so that the same link
 * works once it may go.
 */
export const holdDeleteLink = async (ctx: HookContext) => {
  const token = getToken(ctx);
  if (!token) return;

  const ownerId = await getOwnerId(ctx.context, token);
  const session =
    ownerId && (await getSessionFromCtx(ctx, { disableCookieCache: true }));
  if (session && session.user.id === ownerId) {
    await ctx.context.options.user?.deleteUser?.beforeDelete?.(
      session.user,
      ctx.request,
    );
    return;
  }

  if (
    ctx.path !== "/delete-user/callback" ||
    !ctx.request ||
    !isPageVisit(ctx.request)
  ) {
    return;
  }

  if (!ownerId) {
    throw ctx.redirect(
      getLinkProblemPath({
        kind: LinkKind.DELETE_ACCOUNT,
        reason: LinkReason.SPENT,
      }),
    );
  }

  const cookie = ctx.context.createAuthCookie(COOKIE, {
    maxAge: COOKIE_MAX_AGE,
  });
  ctx.setCookie(cookie.name, token, cookie.attributes);
  throw ctx.redirect("/auth/delete-account");
};

/**
 * Better Auth loses its own sign-out cookies when a deletion is confirmed with
 * a token, so the browser would look signed in until its session cache ends.
 */
export const endDeletedSession = (
  ctx: GenericEndpointContext & { context: { returned?: unknown } },
) => {
  if (
    ctx.path !== "/delete-user" ||
    !ctx.body?.token ||
    isAPIError(ctx.context.returned)
  ) {
    return;
  }

  deleteSessionCookie(ctx);
  const cookie = ctx.context.createAuthCookie(COOKIE);
  ctx.setCookie(cookie.name, "", { ...cookie.attributes, maxAge: 0 });
};

/** The delete link this browser opened before signing in, while it works. */
export const findHeldDeleteLink = async (
  context: Pick<AuthContext, "internalAdapter" | "createAuthCookie">,
  headers: Headers,
) => {
  const token = parseCookies(headers.get("cookie") ?? "").get(
    context.createAuthCookie(COOKIE).name,
  );
  const ownerId = token ? await getOwnerId(context, token) : null;
  return token && ownerId ? { token, ownerId } : null;
};
