import { defineEnv } from "envin";
import * as z from "zod";

import { envConfig } from "@workspace/shared/constants";

import { sharedPreset } from "../../utils/env";

import type { Preset } from "envin/types";

// SMTP when NODEMAILER_HOST is set (local Mailpit, end-to-end tests),
// otherwise Resend. Every key is optional so one deployment needs only its own.
export const preset = {
  id: "resend-or-smtp",
  server: {
    RESEND_API_KEY: z.string().optional(),
    NODEMAILER_HOST: z.string().optional(),
    NODEMAILER_PORT: z.coerce.number().optional(),
    NODEMAILER_USER: z.string().optional(),
    NODEMAILER_PASSWORD: z.string().optional(),
  },
  extends: [sharedPreset],
} as const satisfies Preset;

export const env = defineEnv({
  ...envConfig,
  ...preset,
});
