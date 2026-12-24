import { waitUntil } from "@vercel/functions";

import { EmailTemplate } from "@workspace/email";
import { sendEmail } from "@workspace/email/server";
import { getLocaleFromRequest } from "@workspace/i18n/server";
import { reportFailure } from "@workspace/monitoring-web/server";
import { logger } from "@workspace/shared/logger";

import { VerificationType } from "../types";
import { claimEmail } from "./email-limit";
import { getUrl } from "./utils";

const SIGN_IN_INTERVAL_MS = 5 * 60 * 1000;

interface ConfirmEmail {
  user: { id: string; email: string };
  url: string;
}

const deliver = async ({ user, url }: ConfirmEmail, request?: Request) => {
  // Each sign-in to an unconfirmed account asks for a link, and sign-in
  // allows far more tries than the resend route.
  if (
    request &&
    new URL(request.url).pathname.endsWith("/sign-in/email") &&
    !(await claimEmail(`confirm-email:${user.id}`, SIGN_IN_INTERVAL_MS))
  ) {
    return;
  }

  await sendEmail({
    to: user.email,
    template: EmailTemplate.CONFIRM_EMAIL,
    locale: getLocaleFromRequest(request),
    variables: {
      url: getUrl({
        request,
        url,
        type: VerificationType.CONFIRM_EMAIL,
      }).toString(),
    },
  });
};

/**
 * Doesn't wait for delivery: Better Auth's resend route awaits this, and a
 * slow or failed send there would reveal that the email has an account.
 */
export const sendConfirmEmail = async (
  data: ConfirmEmail,
  request?: Request,
) => {
  waitUntil(
    deliver(data, request).catch((error) => {
      logger.error("Failed to send the confirmation email", error);
      reportFailure(error, { area: "email" });
    }),
  );
};
