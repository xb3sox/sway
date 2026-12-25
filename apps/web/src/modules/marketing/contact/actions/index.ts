"use server";

import { headers } from "next/headers";

import {
  admitFormEmail,
  admitFormSubmission,
} from "@workspace/api/lib/form-limit";
import { EmailTemplate } from "@workspace/email";
import { sendEmail } from "@workspace/email/server";

import env from "../../../../../env.config";
import { contactFormSchema } from "../utils/schema";

import type { SendResult } from "../send-failure";

export const sendContactForm = async (data: unknown): Promise<SendResult> => {
  // Every submission counts, valid or not, before anything is mailed.
  const admission = await admitFormSubmission("contact", await headers());
  if (admission !== "admitted") {
    return { error: admission };
  }

  const parsed = contactFormSchema.safeParse(data);
  if (!parsed.success) {
    return { error: "invalid" };
  }

  if (!(await admitFormEmail("contact"))) {
    return { error: "failed" };
  }

  try {
    await sendEmail({
      to: env.CONTACT_EMAIL,
      template: EmailTemplate.CONTACT_FORM,
      variables: parsed.data,
    });
    return { error: null };
  } catch {
    // `sendEmail` has logged and reported it.
    return { error: "failed" };
  }
};
