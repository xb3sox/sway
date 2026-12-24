import { createTransport } from "nodemailer";

import { logger } from "@workspace/shared/logger";

import { env } from "./env";

import type { EmailProviderStrategy } from "../types";

const from = env.EMAIL_FROM;

export const strategy = {
  send: async ({ to, subject, html, text, headers }) => {
    if (env.NODEMAILER_HOST) {
      const transporter = createTransport({
        host: env.NODEMAILER_HOST,
        port: env.NODEMAILER_PORT,
        auth: {
          user: env.NODEMAILER_USER,
          pass: env.NODEMAILER_PASSWORD,
        },
      });

      await transporter.sendMail({ from, to, subject, html, text, headers });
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
      body: JSON.stringify({ from, to, subject, html, text, headers }),
    });

    if (!response.ok) {
      logger.error(await response.json());
      throw new Error("Could not send email!");
    }
  },
} satisfies EmailProviderStrategy;
