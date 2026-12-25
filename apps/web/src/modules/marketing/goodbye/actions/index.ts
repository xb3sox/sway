"use server";

import { headers } from "next/headers";

import {
  admitFormEmail,
  admitFormSubmission,
} from "@workspace/api/lib/form-limit";
import { EmailTemplate } from "@workspace/email";
import { sendEmail } from "@workspace/email/server";

import env from "../../../../../env.config";
import { feedbackSchema } from "../utils/schema";

import type { SendResult } from "../../contact/send-failure";

/** Anonymous uninstall feedback, mailed to the team like the contact form. */
export const sendUninstallFeedback = async (
  data: unknown,
): Promise<SendResult> => {
  // Every submission counts, valid or not, before anything is mailed.
  const admission = await admitFormSubmission("feedback", await headers());
  if (admission !== "admitted") {
    return { error: admission };
  }

  const parsed = feedbackSchema.safeParse(data);
  if (!parsed.success) {
    return { error: "invalid" };
  }

  if (!(await admitFormEmail("feedback"))) {
    return { error: "failed" };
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
  } catch {
    // `sendEmail` has logged and reported it.
    return { error: "failed" };
  }
};
