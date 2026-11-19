import { defineEnv } from "envin";
import * as z from "zod";

import { envConfig } from "@workspace/shared/constants";

import type { Preset } from "envin/types";

/**
 * SWAY AI env contract. Validated by host apps (api/web); the package itself
 * reads process.env lazily in provider.ts so heuristic-only deployments and
 * tests run without any configuration.
 */
export const preset = {
  id: "ai",
  server: {
    OLLAMA_BASE_URL: z.url().optional(),
    OLLAMA_MODEL: z.string().optional(),
    OPENAI_API_KEY: z.string().optional(),
    OPENAI_BASE_URL: z.url().optional(),
    AI_MODEL: z.string().optional(),
  },
} as const satisfies Preset;

export const env = defineEnv({
  ...envConfig,
  ...preset,
});
