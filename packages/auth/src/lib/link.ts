import { toInternalPath } from "@workspace/shared/utils";

import { VerificationType } from "../types";

/** The links we send by email. */
export const LinkKind = {
  CONFIRM_EMAIL: VerificationType.CONFIRM_EMAIL,
  CHANGE_EMAIL: "change-email",
  MAGIC_LINK: VerificationType.MAGIC_LINK,
  RESET_PASSWORD: "reset-password",
  DELETE_ACCOUNT: VerificationType.DELETE_ACCOUNT,
} as const;

export type LinkKind = (typeof LinkKind)[keyof typeof LinkKind];

/** Why a link doesn't work. Each has its words in `auth:link.reason`. */
export const LinkReason = {
  EXPIRED: "expired",
  /** Better Auth can't tell used from expired once the token is gone. */
  SPENT: "spent",
  /** Cut off, made up, or its account is gone. */
  BROKEN: "broken",
  /** Used before, and it did its job. */
  DONE: "done",
  WRONG_ACCOUNT: "wrongAccount",
  /** The account has a subscription, or an organization only it owns. */
  BLOCKED: "blocked",
  BUSY: "busy",
  FAILED: "failed",
} as const;

export type LinkReason = (typeof LinkReason)[keyof typeof LinkReason];

/** Our own code, next to those of Better Auth. */
export const ACCOUNT_DELETION_BLOCKED = "ACCOUNT_DELETION_BLOCKED";

const REASONS = new Map<string, LinkReason>([
  ["TOKEN_EXPIRED", LinkReason.EXPIRED],
  ["INVALID_TOKEN", LinkReason.SPENT],
  ["USER_NOT_FOUND", LinkReason.BROKEN],
  ["INVALID_USER", LinkReason.WRONG_ACCOUNT],
  [ACCOUNT_DELETION_BLOCKED, LinkReason.BLOCKED],
]);

/** From the email limits. The error page has its own words for these. */
const EMAIL_LIMITS = new Set([
  "EMAIL_LIMIT_REACHED",
  "EMAIL_UNAVAILABLE",
  "TOO_MANY_REQUESTS",
]);

export const isEmailLimit = (code: string) => EMAIL_LIMITS.has(code);

const TOO_MANY_REQUESTS = 429;

/** Turns Better Auth's answer into one of our reasons. */
export const getLinkReason = ({
  kind,
  code,
  status,
}: {
  kind: LinkKind;
  code?: string | null;
  status?: number;
}): LinkReason => {
  if (status === TOO_MANY_REQUESTS) return LinkReason.BUSY;
  // Signed, not stored: it says when it expired, and using it is no error.
  if (kind === LinkKind.CONFIRM_EMAIL && code === "INVALID_TOKEN") {
    return LinkReason.BROKEN;
  }
  return REASONS.get(code ?? "") ?? LinkReason.FAILED;
};

/**
 * Where to go once a new link works: a page of ours, or nothing. Never with
 * an email address.
 */
export const getReturnPath = (path?: string | null) => {
  const internal = toInternalPath(path ?? undefined);
  if (!internal || /^\/api(\/|$)/i.test(internal)) return undefined;

  const [pathname = "", query = ""] = internal.split("#")[0]?.split("?") ?? [];
  const params = new URLSearchParams(query);
  params.delete("email");
  return params.size > 0 ? `${pathname}?${params.toString()}` : pathname;
};

export interface LinkProblem {
  kind: LinkKind;
  reason: LinkReason;
  redirectTo?: string;
}

/** The screen that explains it. Never put a token or an email in here. */
export const getLinkProblemPath = ({
  kind,
  reason,
  redirectTo,
}: LinkProblem) => {
  const params = new URLSearchParams({ link: kind, reason });
  const returnPath = getReturnPath(redirectTo);
  if (returnPath) params.set("redirectTo", returnPath);
  return `/auth/error?${params.toString()}`;
};

type SearchParams = Partial<Record<string, string | string[]>>;

export const parseLinkProblem = ({
  link,
  reason,
  redirectTo,
}: SearchParams): LinkProblem | null => {
  const knownKind = Object.values(LinkKind).find((kind) => kind === link);
  const knownReason = Object.values(LinkReason).find((key) => key === reason);
  if (!knownKind || !knownReason) return null;

  const returnPath =
    typeof redirectTo === "string" ? getReturnPath(redirectTo) : undefined;
  return {
    kind: knownKind,
    reason: knownReason,
    ...(returnPath && { redirectTo: returnPath }),
  };
};
