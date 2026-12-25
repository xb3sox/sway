import { claimFormEmail } from "@workspace/auth/email-budget";
import { reportFailure } from "@workspace/monitoring-web/server";
import { logger } from "@workspace/shared/logger";

import { clientKey } from "../modules/waitlist/client";
import { admitWaitlistAttempt } from "../modules/waitlist/queries";

/** Public forms that mail the team, each limited on its own. */
type PublicForm = "contact" | "feedback";

/** `failed`: the limit could not be checked, so nothing may be sent either. */
type Admission = "admitted" | "tooMany" | "failed";

/**
 * Count one submission of a public form for this client (hashed IP, the
 * waitlist's window and table, keyed apart) and say whether it fits.
 * Fails closed: on any error, a missing table included, it is not admitted.
 */
export const admitFormSubmission = async (
  form: PublicForm,
  headers: Headers,
): Promise<Admission> => {
  try {
    return (await admitWaitlistAttempt(clientKey(form, headers)))
      ? "admitted"
      : "tooMany";
  } catch (error) {
    // A failed query carries its parameters, here the client's hashed address:
    // keep why the database failed, and leave those out.
    const reason = error instanceof Error ? (error.cause ?? error) : error;
    logger.error(`[${form}] rate limit unavailable`, reason);
    reportFailure(reason, { area: "server" });
    return "failed";
  }
};

/** Take one of the day's emails for a valid submission. Fails closed too. */
export const admitFormEmail = async (form: PublicForm) => {
  try {
    return await claimFormEmail();
  } catch (error) {
    logger.error(`[${form}] email limit unavailable`, error);
    reportFailure(error, { area: "email" });
    return false;
  }
};
