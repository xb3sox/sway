import { sendEmail } from "@workspace/email/server";
import { getLocaleFromRequest } from "@workspace/i18n/server";
import { logger } from "@workspace/shared/logger";

import { admitDelivery, afterAnswer } from "./email-gate";

import type { EmailTemplate, EmailVariables } from "@workspace/email";

interface AuthEmail<T extends EmailTemplate> {
  to: string;
  template: T;
  variables: EmailVariables[T];
  /** Who asked: gives the language and the network. */
  request?: Request;
}

/** Send an email if the limits allow it. Never tells the caller they don't. */
export const deliverAuthEmail = async <T extends EmailTemplate>({
  request,
  ...email
}: AuthEmail<T>) => {
  if (!(await admitDelivery(email.to, request))) {
    logger.warn(`Email ${email.template} not sent: over the limit`);
    return;
  }

  await sendEmail({ ...email, locale: getLocaleFromRequest(request) });
};

/**
 * Doesn't wait for delivery: a slow, failed or skipped send would reveal
 * whether the email has an account.
 */
export const sendAuthEmail = async <T extends EmailTemplate>(
  email: AuthEmail<T>,
) => {
  afterAnswer(() => deliverAuthEmail(email));
};
