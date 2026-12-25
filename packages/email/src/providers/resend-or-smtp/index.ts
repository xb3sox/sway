import { createTransport } from "nodemailer";

import { toResponseError, toSmtpError } from "../error";
import { env } from "./env";

import type { EmailProviderStrategy } from "../types";

const from = env.EMAIL_FROM;

export const strategy = {
  send: async ({ to, subject, html, text }) => {
    if (env.NODEMAILER_HOST) {
      const transporter = createTransport({
        host: env.NODEMAILER_HOST,
        port: env.NODEMAILER_PORT,
        auth: {
          user: env.NODEMAILER_USER,
          pass: env.NODEMAILER_PASSWORD,
        },
      });

      await transporter
        .sendMail({ from, to, subject, html, text })
        .catch((error: unknown) => {
          throw toSmtpError(error);
        });
      return;
    }

    if (!env.RESEND_API_KEY) {
      throw new Error(
        "Could not send email: set RESEND_API_KEY or NODEMAILER_HOST.",
      );
    }

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
      },
      body: JSON.stringify({ from, to, subject, html, text }),
    });

    if (!response.ok) {
      throw await toResponseError(response);
    }
  },
} satisfies EmailProviderStrategy;
