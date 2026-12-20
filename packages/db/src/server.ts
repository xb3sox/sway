import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { env } from "./env";
import { getPoolOptions } from "./lib/pool";
import * as schema from "./schema";

const client = postgres(
  env.DATABASE_URL,
  getPoolOptions({
    url: env.DATABASE_URL,
    poolMode: env.DATABASE_POOL_MODE,
    poolMax: env.DATABASE_POOL_MAX,
    isServerless: !!env.VERCEL,
  }),
);
export const db = drizzle({ client, schema, casing: "snake_case" });
