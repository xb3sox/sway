import { APIError, BASE_ERROR_CODES } from "better-auth";

import { EmailTemplate } from "@workspace/email";

import { VerificationType } from "../types";
import { deliverAuthEmail } from "./auth-email";
import { afterAnswer } from "./email-gate";
import { claimEmail } from "./email-limit";
import { getUrl } from "./utils";

const SIGN_IN_INTERVAL_MS = 5 * 60 * 1000;

interface ConfirmEmail {
  user: { id: string; email: string };
  url: string;
}

/** Each sign-in to an unconfirmed account, with its password, asks for a link. */
const isSignIn = (request?: Request) =>
  !!request && new URL(request.url).pathname.endsWith("/sign-in/email");

const deliver = async ({ user, url }: ConfirmEmail, request?: Request) => {
  // Sign-in allows far more tries than the resend route.
  if (
    isSignIn(request) &&
    !(await claimEmail(`confirm-email:${user.id}`, SIGN_IN_INTERVAL_MS))
  ) {
    return;
  }

  await deliverAuthEmail({
    to: user.email,
    template: EmailTemplate.CONFIRM_EMAIL,
    request,
    variables: {
      url: getUrl({
        url,
        type: VerificationType.CONFIRM_EMAIL,
      }).toString(),
    },
  });
};

/**
 * Doesn't wait for delivery: Better Auth's resend route awaits this, and a
 * slow or failed send there would reveal that the email has an account.
 *
 * Sign-in then answers as for a wrong password. Not `async`: only an error
 * thrown right away replaces Better Auth's own answer.
 */
export const sendConfirmEmail = (
  data: ConfirmEmail,
  request?: Request,
): Promise<void> => {
  afterAnswer(() => deliver(data, request));

  if (isSignIn(request)) {
    throw APIError.from(
      "UNAUTHORIZED",
      BASE_ERROR_CODES.INVALID_EMAIL_OR_PASSWORD,
    );
  }
  return Promise.resolve();
};
