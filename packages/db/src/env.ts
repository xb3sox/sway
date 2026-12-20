import { defineEnv } from "envin";
import * as z from "zod";

import { envConfig } from "@workspace/shared/constants";

import type { Preset } from "envin/types";

export const preset = {
  id: "db",
  server: {
    DATABASE_URL: z.url(),
    /** "transaction" turns off prepared statements (PgBouncer/Supavisor transaction mode). Detected from the URL when unset. */
    DATABASE_POOL_MODE: z.enum(["session", "transaction"]).optional(),
    /** Connections per process. Default: 3 on serverless, 10 elsewhere. */
    DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(50).optional(),
    /** Set by Vercel at build and run time. */
    VERCEL: z.string().optional(),
  },
} as const satisfies Preset;

export const env = defineEnv({
  ...envConfig,
  ...preset,
});
