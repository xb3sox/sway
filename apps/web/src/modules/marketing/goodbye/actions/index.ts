"use server";

import { headers } from "next/headers";

import {
  admitFormEmail,
  admitFormSubmission,
} from "@workspace/api/lib/form-limit";
import { EmailTemplate } from "@workspace/email";
import { sendEmail } from "@workspace/email/server";
import { logger } from "@workspace/shared/logger";

import { getTranslation } from "~/lib/i18n";

import env from "../../../../../env.config";
import { feedbackSchema } from "../utils/schema";

/** Anonymous uninstall feedback, mailed to the team like the contact form. */
export const sendUninstallFeedback = async (data: unknown) => {
  const { t } = await getTranslation({ ns: "common" });

  // Every submission counts, valid or not, before anything is mailed.
  if (!(await admitFormSubmission("feedback", await headers()))) {
    return { error: t("error.general") };
  }

  const parsed = feedbackSchema.safeParse(data);
  if (!parsed.success) {
    return { error: t("error.invalid") };
  }

  if (!(await admitFormEmail("feedback"))) {
    return { error: t("error.general") };
  }

  const { reason, message } = parsed.data;
  try {
    await sendEmail({
      to: env.CONTACT_EMAIL,
      template: EmailTemplate.CONTACT_FORM,
      variables: {
        name: "Uninstall feedback",
        email: env.CONTACT_EMAIL,
        message: [`Reason: ${reason ?? "-"}`, message]
          .filter(Boolean)
          .join("\n\n"),
      },
    });
    return { error: null };
  } catch (error) {
    logger.error(error);
    return { error: t("error.general") };
  }
};
