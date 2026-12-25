import { waitUntil } from "@vercel/functions";
import { APIError, getIP, getSessionFromCtx } from "better-auth/api";
import { hashPassword, verifyJWT, verifyPassword } from "better-auth/crypto";
import { AsyncLocalStorage } from "node:async_hooks";
import * as z from "zod";

import { reportFailure } from "@workspace/monitoring-web/server";
import { logger } from "@workspace/shared/logger";
import { redact } from "@workspace/shared/utils";

import {
  claimDailyEmail,
  claimInvitationEmail,
  claimInviter,
  claimMailbox,
  claimNetworkRequest,
} from "./email-budget";
import { keepFailure } from "./failure";
import { getSiteUrl, hasAdminRole } from "./utils";

import type { HookContext } from "../hooks/types";
import type { EmailPool } from "./email-budget";
import type { BetterAuthOptions } from "better-auth";

const OTP_ROUTE = "/email-otp/send-verification-otp";
const SIGN_UP_ROUTE = "/sign-up/email";
const CHANGE_EMAIL_ROUTE = "/change-email";
/** Where the first link of an email change asks for the second. */
const VERIFY_ROUTE = "/verify-email";

const INVITE_ROUTE = "/organization/invite-member";

/** Routes that send an email, and the pool it comes from. */
const EMAIL_ROUTES = {
  [SIGN_UP_ROUTE]: "sign-up",
  "/send-verification-email": "sign-up",
  [INVITE_ROUTE]: "sign-up",
  "/delete-user": "sign-up",
  [CHANGE_EMAIL_ROUTE]: "sign-up",
  [VERIFY_ROUTE]: "sign-up",
  "/sign-in/magic-link": "sign-in",
  "/request-password-reset": "sign-in",
  [OTP_ROUTE]: "sign-in",
} as const satisfies Record<string, EmailPool>;

/**
 * Anyone can ask these about any address, and their routes look up its account:
 * all get the same answer at once, and the route runs after. (A magic link's
 * route looks up nothing; sign-up has to store the account first.)
 */
const ANSWERED_FIRST = {
  "/send-verification-email": {
    endpoint: "sendVerificationEmail",
    answer: { status: true },
  },
  "/request-password-reset": {
    endpoint: "requestPasswordReset",
    answer: {
      status: true,
      message:
        "If this email exists in our system, check your email for the reset link",
    },
  },
  [OTP_ROUTE]: { endpoint: "sendVerificationOTP", answer: { success: true } },
} as const;

type AnsweredFirst = (typeof ANSWERED_FIRST)[keyof typeof ANSWERED_FIRST];
type EmailEndpoints = Record<
  AnsweredFirst["endpoint"],
  (input: {
    body: { email: string; type: "sign-in" };
    headers: Headers;
    request: Request;
    asResponse: false;
  }) => Promise<unknown>
> & {
  signUpEmail: (input: {
    body: { name: string; email: string; password: string };
    headers: Headers;
    request: Request;
    asResponse: true;
  }) => Promise<Response>;
};

const has = <T extends object>(routes: T, path: PropertyKey): path is keyof T =>
  Object.hasOwn(routes, path);

export const ipAddress = {
  // Set by Vercel itself; a client can't choose it.
  ipAddressHeaders: ["x-real-ip", "x-forwarded-for"],
} satisfies NonNullable<BetterAuthOptions["advanced"]>["ipAddress"];

/** One customer's IPv6 is often a whole /56. */
export const getNetwork = (source: Request | Headers) =>
  getIP(source, {
    advanced: { ipAddress: { ...ipAddress, ipv6Subnet: 56 } },
  }) ?? "unknown";

interface Admission {
  startedAt: Date;
  /** Decided before the route ran; unset when the route wasn't counted. */
  isAdmitted?: boolean;
  /** Runs a sign-up again. */
  signUpAgain?: (api: EmailEndpoints) => Promise<Response>;
  /** Compares a stored password with the one of this sign-up. */
  hasPassword?: (hash: string) => Promise<boolean>;
  /** Of the one password this sign-up has. */
  passwordHash?: Promise<string>;
  /** Where a clicked link shows an error. */
  errorPage?: URL;
  /** What waits for the answer; unset once it is out. */
  tasks?: ((api: EmailEndpoints) => Promise<unknown>)[];
}

/**
 * Carries the decision to the email, past the route: the answer and the counts
 * are settled before anything is sent.
 */
const admissions = new AsyncLocalStorage<Admission>();

const run = (task: Promise<unknown>) =>
  waitUntil(
    task.catch((error) => {
      logger.error("Failed after the answer", redact(error));
      // A 4xx is an answer, which nobody waits for here.
      if (!(error instanceof APIError) || error.statusCode >= 500) {
        reportFailure(error, { area: "sign-in" });
      }
    }),
  );

/**
 * Work whose time or failure would show who has an account, like sending. Not
 * done at all when the request fails.
 */
export const afterAnswer = (task: () => Promise<unknown>) => {
  const tasks = admissions.getStore()?.tasks;
  if (tasks) tasks.push(task);
  else run(task());
};

/**
 * Better Auth's own hash, once for each sign-up: it is slow, so a second one
 * in the second run would show in the time.
 */
export const hashPasswordOnce = (password: string) => {
  const admission = admissions.getStore();
  if (!admission?.signUpAgain) return hashPassword(password);
  admission.passwordHash ??= hashPassword(password);
  return admission.passwordHash;
};

/**
 * Whether this sign-up is the same one sent twice at once, like a double click:
 * the account came while it ran, with its own password.
 */
export const isSentTwice = async (createdAt: Date, hash?: string) => {
  const { startedAt, hasPassword } = admissions.getStore() ?? {};
  if (!hash || !startedAt || !hasPassword) return false;
  return createdAt >= startedAt && (await hasPassword(hash));
};

export const withEmailAdmission = (
  handle: () => Promise<Response>,
  api: EmailEndpoints,
) => {
  const tasks: Admission["tasks"] = [];
  const admission: Admission = { startedAt: new Date(), tasks };
  return admissions.run(admission, async () => {
    let response = await handle();
    // Someone else took the address in between: now it has an account.
    if (response.status === 422 && admission.signUpAgain) {
      const lost = response;
      response = await admission.signUpAgain(api).catch((error) => {
        logger.error("Failed to sign up again", redact(error));
        return lost;
      });
    }
    admission.tasks = undefined;

    // Better Auth has several errors for a failed database, by how far it got.
    const { isAdmitted, errorPage } = admission;
    if (isAdmitted !== undefined && [422, 500].includes(response.status)) {
      const [, code] = REFUSALS.failure;
      errorPage?.searchParams.set("error", code);
      return errorPage
        ? Response.redirect(errorPage)
        : Response.json({ code }, { status: 503 });
    }

    for (const task of tasks) {
      run(
        new Promise((resolve) => setTimeout(resolve, 0)).then(() => task(api)),
      );
    }
    return response;
  });
};

const toEmail = (value: unknown) => {
  const email = typeof value === "string" ? value.toLowerCase() : undefined;
  return z.email().safeParse(email).data;
};

/** The mailbox this request asks to write to, unless the route refuses it. */
const getMailbox = async (ctx: HookContext) => {
  const { body } = ctx;
  const email = toEmail(body?.email);
  switch (ctx.path) {
    case "/delete-user":
      // With a token the account is deleted, nothing is sent.
      return body?.token
        ? undefined
        : (await getSessionFromCtx(ctx))?.user.email;
    case CHANGE_EMAIL_ROUTE: {
      const user = (await getSessionFromCtx(ctx))?.user;
      const newEmail = toEmail(body?.newEmail);
      if (!user || !newEmail || newEmail === user.email) return undefined;
      return user.emailVerified ? user.email : newEmail;
    }
    case VERIFY_ROUTE: {
      const change = await verifyJWT<{
        requestType?: string;
        updateTo?: string;
      }>(String(ctx.query?.token), ctx.context.secret);
      return change?.requestType === "change-email-confirmation"
        ? toEmail(change.updateTo)
        : undefined;
    }
    case INVITE_ROUTE:
      return (await getSessionFromCtx(ctx)) ? email : undefined;
    case "/send-verification-email": {
      const user = (await getSessionFromCtx(ctx))?.user;
      return user && (user.emailVerified || user.email !== email)
        ? undefined
        : email;
    }
    case OTP_ROUTE:
      return body?.type === "sign-in" ? email : undefined;
    case SIGN_UP_ROUTE: {
      const { minPasswordLength, maxPasswordLength } =
        ctx.context.password.config;
      return typeof body?.password === "string" &&
        body.password.length >= minPasswordLength &&
        body.password.length <= maxPasswordLength
        ? email
        : undefined;
    }
    default:
      return email;
  }
};

/**
 * Users have no organizations yet. Those who own one from before can't put
 * their own words in one: its name and invitations reach any mailbox.
 */
const isOrganizationText = ({ path, body }: HookContext) =>
  path === INVITE_ROUTE ||
  (path === "/organization/update" &&
    Object.keys(body?.data ?? {}).some((key) => key !== "logo"));

/** NUL or half a character: the database can't store it as it came. */
const UNSTORABLE = /[\0\p{Surrogate}]/u;

/** Why no email goes out. The API puts the codes into words. */
const REFUSALS = {
  network: ["TOO_MANY_REQUESTS", "TOO_MANY_REQUESTS"],
  mailbox: ["TOO_MANY_REQUESTS", "TOO_MANY_REQUESTS"],
  inviter: ["TOO_MANY_REQUESTS", "INVITATIONS_USED_UP"],
  day: ["SERVICE_UNAVAILABLE", "EMAIL_LIMIT_REACHED"],
  failure: ["SERVICE_UNAVAILABLE", "EMAIL_UNAVAILABLE"],
} as const;

interface Claimant {
  network: string;
  /** Who invites someone. */
  inviter?: string;
}

/** Take a place for one email under every limit, or say which one refused. */
const claimPlace = async (
  mailbox: string,
  pool: EmailPool,
  claimant?: Claimant,
): Promise<keyof typeof REFUSALS | undefined> => {
  const { network, inviter } = claimant ?? {};
  try {
    if (network !== undefined) {
      if (!(await claimNetworkRequest(network, pool))) return "network";
      if (inviter && !(await claimInviter(inviter))) return "inviter";
      if (!(await claimMailbox(mailbox, network))) return "mailbox";
    }
    const isCounted = inviter
      ? await claimInvitationEmail()
      : await claimDailyEmail(pool);
    return isCounted ? undefined : "day";
  } catch (error) {
    logger.error("Failed to count an email request", redact(error));
    reportFailure(error, { area: "email" });
    keepFailure(error);
    return "failure";
  }
};

/**
 * Count a request for an email, before its route looks up any account. Only
 * the network's limit, inviting people and changing one's own address show in the
 * answer; past any other limit it is the usual one and nothing is sent.
 */
export const limitEmailRequests = async (ctx: HookContext) => {
  if (isOrganizationText(ctx)) {
    const session = await getSessionFromCtx(ctx, { disableCookieCache: true });
    if (session && !hasAdminRole(session.user.role)) {
      throw new APIError("FORBIDDEN", {
        code: "YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_ORGANIZATION",
        message: "You are not allowed to update this organization",
      });
    }
  }

  const { path, request } = ctx;
  const source = request ?? ctx.headers;
  const admission = admissions.getStore();
  // Counted already: this is the route itself, after the answer.
  if (admission?.isAdmitted !== undefined) return;
  if (!source || !has(EMAIL_ROUTES, path)) return;
  // Only a new account is stored, so a failure there would tell it is new.
  if (
    path === SIGN_UP_ROUTE &&
    Object.values(ctx.body ?? {}).some(
      (value) => typeof value === "string" && UNSTORABLE.test(value),
    )
  ) {
    throw new APIError("BAD_REQUEST", {
      code: "VALIDATION_ERROR",
      message: "Validation error",
    });
  }
  const mailbox = await getMailbox(ctx);
  if (!mailbox) return;

  // A clicked link, maybe where no one is signed in.
  const errorPage =
    path === VERIFY_ROUTE ? getSiteUrl("/auth/error") : undefined;
  const network = getNetwork(source);
  const inviter =
    path === INVITE_ROUTE ? (await getSessionFromCtx(ctx))?.user.id : undefined;
  const refusal = await claimPlace(mailbox, EMAIL_ROUTES[path], {
    network,
    inviter,
  });
  if (admission) {
    admission.isAdmitted = !refusal;
    if (errorPage) admission.errorPage = errorPage;
  }

  if (refusal) {
    logger.warn(`Email for ${path} not sent: ${refusal} limit`);
    const [status, code] = REFUSALS[refusal];
    if (errorPage) {
      errorPage.searchParams.set("error", code);
      throw ctx.redirect(errorPage.toString());
    }
    const isShown =
      refusal === "network" ||
      refusal === "inviter" ||
      refusal === "failure" ||
      (refusal === "day" && path === INVITE_ROUTE);
    if (isShown || path === CHANGE_EMAIL_ROUTE) {
      throw new APIError(status, { code });
    }
  }

  if (admission && request && path === SIGN_UP_ROUTE) {
    const { headers } = request;
    const input = { headers, request: new Request(request.url, { headers }) };
    const password: unknown = ctx.body?.password;
    if (typeof password === "string") {
      admission.hasPassword = (hash) => verifyPassword({ hash, password });
    }
    admission.signUpAgain = (api) =>
      api.signUpEmail({ ...input, body: ctx.body, asResponse: true });
  }
  if (!admission || !request || !has(ANSWERED_FIRST, path)) return;
  const { endpoint, answer } = ANSWERED_FIRST[path];
  if (!refusal) {
    const { headers } = request;
    // The body of the request itself is used up.
    const input = { headers, request: new Request(request.url, { headers }) };
    admission.tasks?.push((api) =>
      api[endpoint]({ ...input, body: ctx.body, asResponse: false }),
    );
  }
  return ctx.json(answer);
};

/**
 * Whether an email may go out. The hook didn't count those that only confirm
 * an address after a password sign-in.
 */
export const admitDelivery = async (to: string, request?: Request) =>
  admissions.getStore()?.isAdmitted ??
  !(await claimPlace(
    to,
    "sign-up",
    request && { network: getNetwork(request) },
  ));
