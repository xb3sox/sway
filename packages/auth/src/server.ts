import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { expo } from "@better-auth/expo";
import { i18n, locales, TranslationDictionary } from "@better-auth/i18n";
import { passkey } from "@better-auth/passkey";
import { waitUntil } from "@vercel/functions";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { betterAuth } from "better-auth/minimal";
import { nextCookies } from "better-auth/next-js";
import {
  anonymous,
  emailOTP,
  magicLink,
  twoFactor,
  organization,
  admin,
  oneTap,
  lastLoginMethod,
} from "better-auth/plugins";

import * as schema from "@workspace/db/schema";
import { db } from "@workspace/db/server";
import { EmailTemplate } from "@workspace/email";
import { config, Locale } from "@workspace/i18n";
import { reportFailure } from "@workspace/monitoring-web/server";
import { logger } from "@workspace/shared/logger";
import { redact } from "@workspace/shared/utils";

import { env } from "./env";
import { hooks } from "./hooks";
import {
  accountRemovalHooks,
  assertDeletionMayGoOn,
} from "./lib/account-deletion";
import { sendAuthEmail } from "./lib/auth-email";
import { refuseMalformedCallback } from "./lib/callback-url";
import { sendConfirmEmail } from "./lib/confirm-email";
import {
  endDeletedSession,
  findHeldDeleteLink,
  holdDeleteLink,
} from "./lib/delete-link";
import {
  afterAnswer,
  hashPasswordOnce,
  ipAddress,
  limitEmailRequests,
  withEmailAdmission,
} from "./lib/email-gate";
import { notifyExistingAccount } from "./lib/existing-account";
import { keepFailure, logAuth, withAuthFailure } from "./lib/failure";
import { answerLink } from "./lib/link-answer";
import { passwordRule } from "./lib/password-rule";
import { PASSWORD_LENGTH } from "./lib/schema";
import { syncSubscriptionSeats } from "./lib/server";
import { getTakenEmailAnswer } from "./lib/sign-up-answer";
import { queueSignUp } from "./lib/sign-up-lock";
import { getSiteUrl, getUrl, hasAdminRole, trustedOrigins } from "./lib/utils";
import { ac, roles } from "./rbac";
import { AuthProvider, SocialProvider, VerificationType } from "./types";

export const auth = betterAuth({
  appName: "YOVLO",
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60, // 5 minutes
    },
  },
  user: {
    deleteUser: {
      enabled: true,
      beforeDelete: ({ id }) => assertDeletionMayGoOn(id),
      sendDeleteAccountVerification: async ({ user, url }, request) =>
        sendAuthEmail({
          to: user.email,
          template: EmailTemplate.DELETE_ACCOUNT,
          request,
          variables: {
            url: getUrl({
              url,
              type: VerificationType.DELETE_ACCOUNT,
            }).toString(),
          },
        }),
    },
    changeEmail: {
      enabled: true,
      updateEmailWithoutVerification: false,
      sendChangeEmailConfirmation: async ({ user, newEmail, url }, request) =>
        sendAuthEmail({
          to: user.email,
          template: EmailTemplate.CHANGE_EMAIL,
          request,
          variables: {
            url: getUrl({
              url,
              type: VerificationType.CONFIRM_EMAIL,
            }).toString(),
            newEmail,
          },
        }),
    },
  },
  trustedOrigins,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: PASSWORD_LENGTH.min,
    maxPasswordLength: PASSWORD_LENGTH.max,
    requireEmailVerification: true,
    revokeSessionsOnPasswordReset: true,
    password: { hash: hashPasswordOnce },
    onExistingUserSignUp: async (data, request) =>
      afterAnswer(() => notifyExistingAccount(data, request)),
    customSyntheticUser: getTakenEmailAnswer,
    sendResetPassword: async ({ user, url }, request) =>
      sendAuthEmail({
        to: user.email,
        template: EmailTemplate.RESET_PASSWORD,
        request,
        variables: {
          url: getUrl({ url, fallback: "/auth/password/update" }).toString(),
        },
      }),
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: sendConfirmEmail,
  },
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
    // A failed sign-up must not leave an account without its password.
    transaction: true,
  }),
  databaseHooks: {
    ...accountRemovalHooks,
    user: hooks.user,
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      refuseMalformedCallback(ctx);
      queueSignUp(ctx);
      await holdDeleteLink(ctx);
      return limitEmailRequests(ctx);
    }),
    after: createAuthMiddleware(async (ctx) => {
      endDeletedSession(ctx);

      if (ctx.path !== "/organization/leave") {
        return;
      }

      const organizationId = ctx.body?.organizationId;
      if (typeof organizationId === "string") {
        await syncSubscriptionSeats(organizationId);
      }
    }),
  },
  plugins: [
    i18n({
      detection: ["cookie", "header"],
      translations: {
        en: locales.en,
        // Arabic falls back to the English auth dictionary until upstream ships ar.
        ar: locales.en,
        es: locales.es,
      } satisfies Record<Locale, TranslationDictionary>,
      localeCookie: config.cookie,
      defaultLocale: config.defaultLocale,
    }),
    magicLink({
      sendMagicLink: async ({ email, url }, ctx) =>
        sendAuthEmail({
          to: email,
          template: EmailTemplate.MAGIC_LINK,
          request: ctx?.request,
          variables: {
            url: getUrl({
              url,
              type: VerificationType.MAGIC_LINK,
            }).toString(),
          },
        }),
    }),
    emailOTP({
      // A stranger who asks must not end the code its owner already has.
      resendStrategy: "reuse",
      // Codes only sign in: no other type is emailed, so make none.
      generateOTP: ({ type }) => {
        if (type !== "sign-in") {
          throw new APIError("BAD_REQUEST", { message: "Invalid OTP type" });
        }
        return undefined;
      },
      async sendVerificationOTP({ email, otp, type }, ctx) {
        if (type !== "sign-in") {
          /* Handle other types if you want to use OTP verification
          for other purposes (e.g. change email, delete account, etc.) */
          return;
        }

        return sendAuthEmail({
          to: email,
          template: EmailTemplate.SIGN_IN_OTP,
          request: ctx?.request,
          variables: { otp, url: getSiteUrl("/auth/login").toString() },
        });
      },
    }),
    passkey(),
    twoFactor(),
    anonymous({
      emailDomainName: "yovlo.co",
    }),
    admin(),
    passwordRule,
    organization({
      requireEmailVerificationOnInvitation: true,
      // Invitations carry the organization's own words to any mailbox.
      allowUserToCreateOrganization: (user) => hasAdminRole(user.role),
      sendInvitationEmail: async (
        { invitation, inviter, organization },
        request,
      ) => {
        const url = getSiteUrl("/auth/join");
        url.searchParams.set("invitationId", invitation.id);
        url.searchParams.set("email", invitation.email);

        return sendAuthEmail({
          to: invitation.email,
          template: EmailTemplate.ORGANIZATION_INVITATION,
          request,
          variables: {
            url: url.toString(),
            inviter: inviter.user.name,
            organization: organization.name,
          },
        });
      },
      ac,
      roles,
      organizationHooks: hooks.organization,
    }),
    lastLoginMethod({
      customResolveMethod: (ctx) => {
        switch (ctx.path) {
          case "/magic-link/verify":
            return AuthProvider.MAGIC_LINK;
          case "/passkey/verify-authentication":
            return AuthProvider.PASSKEY;
          case "/sign-in/email-otp":
            return AuthProvider.EMAIL_OTP;
          default:
            return null;
        }
      },
    }),
    oneTap(),
    expo(),
    nextCookies(),
  ],
  // Asking for a delete link sends an email, like the routes that Better Auth
  // itself limits to 3 a minute.
  rateLimit: { customRules: { "/delete-user": { window: 60, max: 3 } } },
  // No guest accounts (#268); the plugin stays so existing guests keep working.
  disabledPaths: [
    "/sign-in/anonymous",
    // Sign-in by emailed code is off. To bring it back, remove these two and
    // restore `emailOtp` in apps/web/src/config/auth.ts.
    "/email-otp/send-verification-otp",
    "/sign-in/email-otp",
    // Codes only sign in; no app of ours uses these.
    "/email-otp/check-verification-otp",
    "/email-otp/verify-email",
    "/email-otp/request-password-reset",
    "/forget-password/email-otp",
    "/email-otp/reset-password",
    "/email-otp/request-email-change",
    "/email-otp/change-email",
  ],
  socialProviders: {
    [SocialProvider.APPLE]: {
      clientId: env.APPLE_CLIENT_ID,
      clientSecret: env.APPLE_CLIENT_SECRET,
      appBundleIdentifier: env.APPLE_APP_BUNDLE_IDENTIFIER,
    },
    [SocialProvider.GOOGLE]: {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
    },
    // Kept for accounts already linked; no sign-in button offers it (#268).
    [SocialProvider.GITHUB]: {
      clientId: env.GITHUB_CLIENT_ID,
      clientSecret: env.GITHUB_CLIENT_SECRET,
      disableSignUp: true,
    },
  },
  advanced: {
    cookiePrefix: "yovlo",
    ipAddress,
    // Emails go out after the response, so its timing says nothing about who
    // has an account. Outside Vercel the promise just keeps running.
    backgroundTasks: { handler: waitUntil },
    database: {
      joins: true,
    },
    cookies: {
      state: {
        attributes: {
          sameSite: "none",
          secure: true,
        },
      },
    },
  },
  // Without this the router prints the error itself, past our log.
  onAPIError: { throw: true },
  logger: {
    log: logAuth,
  },
});

/** The answer of Better Auth. It throws when it fails, or has a 500 with a text. */
const answerAuth = async (request: Request) => {
  try {
    const response = await auth.handler(request);
    // The library no longer logs its own 500s itself.
    if (response.status >= 500 && response.body) {
      logger.error(
        "Sign-in request failed",
        redact(await response.clone().text()),
      );
    }
    return response;
  } catch (error) {
    logger.error("Sign-in request failed", redact(error));
    keepFailure(error);
    return new Response(null, { status: 500 });
  }
};

/** Answers an auth request and says why, when it failed. */
export const handleAuth = async (request: Request) => {
  let hasFailed = false;
  const { response, error } = await withAuthFailure(() =>
    withEmailAdmission(async () => {
      const answer = await answerAuth(request);
      hasFailed = answer.status >= 500;
      return answer;
    }, auth.api),
  );
  const answer = await answerLink(request, response);

  // The visitor gets a page instead of the 500 that alerts us.
  if (hasFailed && answer.status < 400) {
    reportFailure(error ?? new Error("An emailed link failed"), {
      area: "sign-in",
      route: "/api/auth/*",
    });
  }

  return { response: answer, error };
};

/** See `holdDeleteLink`. */
export const getHeldDeleteLink = async (headers: Headers) =>
  findHeldDeleteLink(await auth.$context, headers);

export type AuthErrorCode = keyof typeof auth.$ERROR_CODES;
export type Session = typeof auth.$Infer.Session;
export type User = Session["user"];
export type Invitation = typeof auth.$Infer.Invitation;
export type Organization = typeof auth.$Infer.Organization;
export type ActiveOrganization = typeof auth.$Infer.ActiveOrganization;
export type Member = typeof auth.$Infer.Member;
export type Permissions = NonNullable<
  NonNullable<
    Parameters<typeof auth.api.hasPermission>[0]
  >["body"]["permissions"]
>;

export * from "./hooks";
export * from "./lib/open-subscription";
export * from "./lib/server";
