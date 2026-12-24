import { reportFailure } from "@workspace/monitoring-web/server";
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
    reportFailure(error, { area: "server" });
    return false;
  }
};
