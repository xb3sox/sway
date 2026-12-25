import { createTransport } from "nodemailer";

import { toSmtpError } from "../error";
import { env } from "./env";

import type { EmailProviderStrategy } from "../types";

const from = env.EMAIL_FROM;

export const strategy = {
  send: async ({ to, subject, html, text }) => {
    const transporter = createTransport({
      host: env.NODEMAILER_HOST,
      port: env.NODEMAILER_PORT,
      auth: {
        user: env.NODEMAILER_USER,
        pass: env.NODEMAILER_PASSWORD,
      },
    });

    await transporter
      .sendMail({
        from,
        to,
        subject,
        html,
        text,
      })
      .catch((error: unknown) => {
        throw toSmtpError(error);
      });
  },
} satisfies EmailProviderStrategy;
