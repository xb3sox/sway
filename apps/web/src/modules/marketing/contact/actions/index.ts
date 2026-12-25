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
import { contactFormSchema } from "../utils/schema";

export const sendContactForm = async (data: unknown) => {
  const { t } = await getTranslation({ ns: "common" });

  // Every submission counts, valid or not, before anything is mailed.
  if (!(await admitFormSubmission("contact", await headers()))) {
    return { error: t("error.general") };
  }

  const parsed = contactFormSchema.safeParse(data);
  if (!parsed.success) {
    return { error: t("error.invalid") };
  }

  if (!(await admitFormEmail("contact"))) {
    return { error: t("error.general") };
  }

  try {
    await sendEmail({
      to: env.CONTACT_EMAIL,
      template: EmailTemplate.CONTACT_FORM,
      variables: parsed.data,
    });
    return { error: null };
  } catch (error) {
    logger.error(error);
    return { error: t("error.general") };
  }
};
