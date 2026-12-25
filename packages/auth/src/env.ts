import { defineEnv } from "envin";
import * as z from "zod";

import { envConfig, NodeEnv } from "@workspace/shared/constants";

import { dailyLimitSchema } from "./lib/daily-limit";

import type { Preset } from "envin/types";

export const preset = {
  id: "auth",
  server: {
    BETTER_AUTH_SECRET: z.string(),

    /** All emails we send in a day (UTC). Keep it under the plan's limit. */
    EMAIL_DAILY_LIMIT: dailyLimitSchema,
    /** Gets the daily limit alert. */
    CONTACT_EMAIL: z.preprocess(
      (value) => (value === "" ? undefined : value),
      z.email().optional(),
    ),

    APPLE_CLIENT_ID: z.string().optional().default(""),
    APPLE_CLIENT_SECRET: z.string().optional().default(""),
    APPLE_APP_BUNDLE_IDENTIFIER: z.string().optional().default(""),
    GOOGLE_CLIENT_ID: z.string().optional().default(""),
    GOOGLE_CLIENT_SECRET: z.string().optional().default(""),
    GITHUB_CLIENT_ID: z.string().optional().default(""),
    GITHUB_CLIENT_SECRET: z.string().optional().default(""),

    CHROME_EXTENSION_ID: z.string().optional(),
    EDGE_EXTENSION_ID: z.string().optional(),
    MOBILE_APP_SCHEME: z.string().optional(),

    SEED_EMAIL: z.email().optional().default("me@example.com"),
    SEED_PASSWORD: z.string().optional().default("Pa$$w0rd"),
    /** Extra users for end-to-end tests that run side by side. */
    SEED_WORKER_USERS: z.coerce.number().int().min(0).optional().default(0),
  },
} as const satisfies Preset;

export const env = defineEnv({
  ...envConfig,
  ...preset,
  shared: {
    NODE_ENV: z.enum(NodeEnv).default(NodeEnv.DEVELOPMENT),
  },
});
