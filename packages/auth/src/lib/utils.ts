import * as z from "zod";

import {
  getOrigin,
  matchesPattern,
  mergeSearchParams,
} from "@workspace/shared/utils";

import { MemberRole, UserRole } from "../types";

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

const isTrustedOrigin = (candidate: string, request?: Request) => {
  try {
    const _url = new URL(candidate);
  } catch {
    return false;
  }

  const origins = [
    ...trustedOrigins,
    ...(request?.url ? [new URL(request.url).origin] : []),
  ];

  return origins.some((origin) => matchesPattern(candidate, origin));
};

export const getUrl = ({
  request,
  url,
  type,
}: {
  request?: Request;
  url?: string;
  type?: string;
}) => {
  const passedUrl = request?.headers.get("x-url");
  const expoOrigin = request?.headers.get("expo-origin");

  let resultUrl: URL;

  if (passedUrl && isTrustedOrigin(passedUrl, request)) {
    // Base on x-url; merge in params from provided `url` without overwriting existing keys
    resultUrl = new URL(passedUrl);
    if (url) {
      const urlObj = new URL(
        url,
        getOrigin(resultUrl.toString()) ?? expoOrigin ?? undefined,
      );
      mergeSearchParams(resultUrl, urlObj, { overwrite: false });
    }
  } else if (expoOrigin && isTrustedOrigin(expoOrigin, request)) {
    // For Expo/mobile, base on expo-origin; if `url` has a query, adopt it entirely
    resultUrl = new URL(expoOrigin);
    if (url) {
      const targetUrl = new URL(url);
      if (targetUrl.search) {
        mergeSearchParams(resultUrl, targetUrl, { replace: true });
      }
    }
  } else {
    // For web, use the provided URL or fall back to the request URL
    resultUrl = new URL(url ?? request?.url ?? "");
  }

  if (type) {
    resultUrl.searchParams.set("type", type);
  }

  return resultUrl;
};

const hierarchy: MemberRole[] = [
  MemberRole.MEMBER,
  MemberRole.ADMIN,
  MemberRole.OWNER,
];

export const generateName = (email?: string) => {
  return email?.split("@")[0]?.trim() ?? "Anonymous";
};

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

export const hasAdminPermission = (user: User) =>
  user.role?.split(",").includes(UserRole.ADMIN) ?? false;
