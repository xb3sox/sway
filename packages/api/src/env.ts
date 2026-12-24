import { defineEnv } from "envin";
import * as z from "zod";

import { preset as auth } from "@workspace/auth/env";
import { preset as billingMobile } from "@workspace/billing-mobile/server/env";
import { preset as billingWeb } from "@workspace/billing-web/env";
import { preset as db } from "@workspace/db/env";
import { preset as email } from "@workspace/email/env";
import { preset as monitoring } from "@workspace/monitoring-web/env";
import { envConfig, NodeEnv } from "@workspace/shared/constants";
import { preset as storage } from "@workspace/storage/env";

import type { Preset } from "envin/types";

export const preset = {
  id: "api",
  server: {
    OPENAI_API_KEY: z.string().optional(), // change it to your provider API key (e.g. ANTHROPIC_API_KEY if you use Anthropic)
    /** Cloud drafts: an OpenAI Responses model id (see @ai-sdk/openai). */
    YOVLO_DRAFT_MODEL: z.string().min(1).optional().default("gpt-6-luna"),
    /** Output token cap per cloud draft (cost guard, docs/unit-economics.md). */
    YOVLO_DRAFT_MAX_OUTPUT_TOKENS: z.coerce
      .number()
      .int()
      .min(64)
      .max(2_048)
      .optional()
      .default(512),
    /** Remote kill switches (GET /api/yovlo/flags): "off" stops it in every install. */
    YOVLO_AUTOMATION: z.enum(["on", "off"]).optional().default("on"),
    YOVLO_PHOTO_OPENERS: z.enum(["on", "off"]).optional().default("on"),
    /** "on" offers Autopilot and auto-swipe in the EU, EEA and UK too. */
    YOVLO_AUTOMATION_EU_UK: z.enum(["on", "off"]).optional().default("off"),
    /** Bearer of the daily cleanup (/api/waitlist/cleanup); unset refuses it. */
    CRON_SECRET: z.string().optional(),
  },
  extends: [auth, billingWeb, billingMobile, db, email, storage, monitoring],
} as const satisfies Preset;

export const env = defineEnv({
  ...envConfig,
  ...preset,
  shared: {
    NODE_ENV: z.enum(NodeEnv).default(NodeEnv.DEVELOPMENT),
    /** The site, for links that leave it. */
    NEXT_PUBLIC_URL: z.url().optional(),
  },
  env: {
    ...process.env,
    NEXT_PUBLIC_URL: process.env.NEXT_PUBLIC_URL,
    NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,

    NEXT_PUBLIC_POSTHOG_KEY: process.env.NEXT_PUBLIC_POSTHOG_KEY,
    NEXT_PUBLIC_POSTHOG_HOST: process.env.NEXT_PUBLIC_POSTHOG_HOST,
  },
});
