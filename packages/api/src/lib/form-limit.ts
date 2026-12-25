import { claimFormEmail } from "@workspace/auth/email-budget";
import { logger } from "@workspace/shared/logger";

import { clientKey } from "../modules/waitlist/client";
import { admitWaitlistAttempt } from "../modules/waitlist/queries";

/** Public forms that mail the team, each limited on its own. */
type PublicForm = "contact" | "feedback";

/**
 * Count one submission of a public form for this client (hashed IP, the
 * waitlist's window and table, keyed apart) and say whether it fits.
 * Fails closed: any error, a missing table included, refuses it.
 */
export const admitFormSubmission = async (
  form: PublicForm,
  headers: Headers,
) => {
  try {
    return await admitWaitlistAttempt(await clientKey(form, headers));
  } catch (error) {
    logger.error(`[${form}] rate limit unavailable`, error);
    return false;
  }
};

/** Take one of the day's emails for a valid submission. Fails closed too. */
export const admitFormEmail = async (form: PublicForm) => {
  try {
    return await claimFormEmail();
  } catch (error) {
    logger.error(`[${form}] email limit unavailable`, error);
    return false;
  }
};
