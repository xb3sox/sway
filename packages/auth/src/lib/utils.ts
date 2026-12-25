import * as z from "zod";

import { MemberRole, UserRole } from "../types";
import { toPagePath } from "./return-path";

import type { User } from "../types";

/* Chrome Web Store / Edge Add-ons IDs: 32 chars, a-p only */
const extensionIdSchema = z.string().regex(/^[a-p]{32}$/);
/* RFC 3986 scheme, e.g. "yovlo" (no "://") */
const appSchemeSchema = z.string().regex(/^[a-z][a-z0-9+.-]*$/);

interface TrustedOriginsEnv {
  NODE_ENV?: string;
  /** One ID, or several split by commas (tester build, then store build). */
  CHROME_EXTENSION_ID?: string;
  EDGE_EXTENSION_ID?: string;
  MOBILE_APP_SCHEME?: string;
}

/** The valid IDs in a comma-separated list; anything else is dropped. */
const parseExtensionIds = (list = "") =>
  list
    .split(",")
    .map((id) => id.trim())
    .filter((id) => extensionIdSchema.safeParse(id).success);

/**
 * Exact origins allowed for credentialed `/api` calls (CORS, CSRF) and
 * Better Auth redirects. Never a bare `chrome-extension://` prefix: that
 * would trust every installed extension.
 */
export const getTrustedOrigins = (env: TrustedOriginsEnv): string[] => {
  const extensionIds = new Set([
    ...parseExtensionIds(env.CHROME_EXTENSION_ID),
    ...parseExtensionIds(env.EDGE_EXTENSION_ID),
  ]);
  const extensionOrigins = [...extensionIds].map(
    (id) => `chrome-extension://${id}`,
  );
  const appScheme = appSchemeSchema.safeParse(env.MOBILE_APP_SCHEME);

  return [
    ...extensionOrigins,
    ...(appScheme.success ? [`${appScheme.data}://`] : []),
    /* Needed only for Apple ID authentication */
    "https://appleid.apple.com",
    ...(env.NODE_ENV !== "production"
      ? ["http://localhost*", "https://localhost*", "exp://"]
      : []),
  ];
};

export const trustedOrigins = getTrustedOrigins(process.env);

/**
 * A page on our own site. Only our configuration says where that is: whoever
 * sends a request chooses its headers and its host.
 */
export const getSiteUrl = (path = "/") => {
  const site =
    process.env.NEXT_PUBLIC_URL ||
    (process.env.NODE_ENV === "production" ? "" : "http://localhost:3000");
  if (!site) throw new Error("NEXT_PUBLIC_URL is not set");

  return new URL(`${new URL(site).origin}/${path.replace(/^\/+/, "")}`);
};

const AUTH_PATH = "/api/auth";

/** Where a link may lead once it worked: a page of ours, or nothing. */
export const toReturnPath = (value?: string | null) => {
  const { origin } = getSiteUrl();
  return toPagePath(
    value?.startsWith(`${origin}/`) ? value.slice(origin.length) : value,
  );
};

/**
 * The link for an email, from the one Better Auth made: its route and token,
 * on our own site. It takes nothing from the request, apart from return paths
 * that stay on our site.
 */
export const getUrl = ({
  url,
  type,
  fallback = "/",
}: {
  url: string;
  type?: string;
  /** Where to go when there is no safe return path. */
  fallback?: string;
}) => {
  // Better Auth leaves out the host and its base path outside a request.
  const { pathname, searchParams } = new URL(url, getSiteUrl());
  const result = getSiteUrl(
    pathname.startsWith(`${AUTH_PATH}/`) ? pathname : `${AUTH_PATH}${pathname}`,
  );

  const params = {
    token: searchParams.get("token"),
    callbackURL: toReturnPath(searchParams.get("callbackURL")) ?? fallback,
    newUserCallbackURL: toReturnPath(searchParams.get("newUserCallbackURL")),
    errorCallbackURL: toReturnPath(searchParams.get("errorCallbackURL")),
    type,
  };
  for (const [key, value] of Object.entries(params)) {
    if (value) result.searchParams.set(key, value);
  }

  return result;
};

const hierarchy: MemberRole[] = [
  MemberRole.MEMBER,
  MemberRole.ADMIN,
  MemberRole.OWNER,
];

export const generateName = (email?: string) => {
  return email?.split("@")[0]?.trim() ?? "Anonymous";
};

/** The name a new account gets. */
export const getUserName = ({
  name,
  email,
}: {
  name?: string;
  email?: string;
}) => name?.trim() || generateName(email);

export const getAllRolesAtOrBelow = (role: MemberRole): MemberRole[] => {
  const idx = hierarchy.indexOf(role);
  if (idx === -1) return [];

  return hierarchy.slice(0, idx + 1);
};

export const getAllRolesAtOrAbove = (role: MemberRole): MemberRole[] => {
  const idx = hierarchy.indexOf(role);
  if (idx === -1) return [];
  return hierarchy.slice(idx, hierarchy.length);
};

export const hasAdminRole = (role: unknown) =>
  typeof role === "string" && role.split(",").includes(UserRole.ADMIN);

export const hasAdminPermission = (user: User) => hasAdminRole(user.role);
