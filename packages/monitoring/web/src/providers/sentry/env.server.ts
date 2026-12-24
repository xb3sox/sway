import { defineEnv } from "envin";
import * as z from "zod";

import { envConfig } from "@workspace/shared/constants";

import type { Preset } from "envin/types";

// Server only: without a `NEXT_PUBLIC_` prefix the key can't reach the browser.
// Every value is optional; no `SENTRY_DSN` means errors only go to the log.
export const preset = {
  id: "sentry-server",
  server: {
    SENTRY_DSN: z.string().optional(),
    /** Defaults to Vercel's: `production` or `preview` (staging). */
    SENTRY_ENVIRONMENT: z.string().optional(),
    VERCEL_ENV: z.string().optional(),
    VERCEL_GIT_COMMIT_SHA: z.string().optional(),
  },
} as const satisfies Preset;

export const env = defineEnv({
  ...envConfig,
  ...preset,
});
