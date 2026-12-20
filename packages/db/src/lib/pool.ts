/** PgBouncer/Supavisor transaction mode: prepared statements break across clients. */
const TRANSACTION_POOLER_PORT = "6543";
/** Neon's pooled endpoint (`ep-…-pooler.<region>…`) runs PgBouncer in transaction mode. */
const NEON_POOLER_HOST = /-pooler\./;

const LOCAL_MAX = 10;
/** Few sockets per function instance: many instances share one database limit. */
const SERVERLESS_MAX = 3;

export type PoolMode = "session" | "transaction";

export interface PoolInput {
  url: string;
  /** Explicit `DATABASE_POOL_MODE`; wins over detection from the URL. */
  poolMode?: PoolMode;
  /** Explicit `DATABASE_POOL_MAX`; wins over the defaults. */
  poolMax?: number;
  /** Running on a serverless platform (e.g. `VERCEL` is set). */
  isServerless: boolean;
}

/** The postgres.js (`postgres`) client options this module sets. */
export interface PoolOptions {
  max: number;
  prepare: boolean;
  idle_timeout: number;
}

/** Picks postgres.js client options that are safe for the given connection. */
export const getPoolOptions = ({
  url,
  poolMode,
  poolMax,
  isServerless,
}: PoolInput): PoolOptions => {
  const mode = poolMode ?? detectPoolMode(url);
  return {
    max: poolMax ?? (isServerless ? SERVERLESS_MAX : LOCAL_MAX),
    prepare: mode !== "transaction",
    idle_timeout: 20,
  };
};

export const detectPoolMode = (url: string): PoolMode => {
  const parsed = parseUrl(url);
  if (!parsed) return "session";
  if (parsed.port === TRANSACTION_POOLER_PORT) return "transaction";
  if (NEON_POOLER_HOST.test(parsed.hostname)) return "transaction";
  return "session";
};

const parseUrl = (url: string): URL | null => {
  try {
    return new URL(url);
  } catch {
    return null;
  }
};
