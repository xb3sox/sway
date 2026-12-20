import { describe, expect, it } from "vitest";

import { detectPoolMode, getPoolOptions } from "./pool";

const LOCAL = "postgres://localhost:5432/core";
const SUPABASE_TX =
  "postgres://aws-0-eu-central-1.pooler.supabase.com:6543/postgres";
const SUPABASE_SESSION =
  "postgres://aws-0-eu-central-1.pooler.supabase.com:5432/postgres";
const NEON_POOLED =
  "postgres://ep-cool-name-123-pooler.eu-central-1.aws.neon.tech/neondb";

describe("detectPoolMode", () => {
  it.each([
    [LOCAL, "session"],
    [SUPABASE_SESSION, "session"],
    [SUPABASE_TX, "transaction"],
    [NEON_POOLED, "transaction"],
    ["not a url", "session"],
  ])("%s → %s", (url, mode) => {
    expect(detectPoolMode(url)).toBe(mode);
  });
});

describe("getPoolOptions", () => {
  it("keeps local dev and tests on the defaults", () => {
    expect(getPoolOptions({ url: LOCAL, isServerless: false })).toEqual({
      max: 10,
      prepare: true,
      idle_timeout: 20,
    });
  });

  it("uses few connections and no prepared statements on a serverless transaction pooler", () => {
    expect(getPoolOptions({ url: SUPABASE_TX, isServerless: true })).toEqual({
      max: 3,
      prepare: false,
      idle_timeout: 20,
    });
  });

  it("lets DATABASE_POOL_MODE and DATABASE_POOL_MAX override detection", () => {
    expect(
      getPoolOptions({
        url: LOCAL,
        poolMode: "transaction",
        poolMax: 1,
        isServerless: false,
      }),
    ).toMatchObject({ max: 1, prepare: false });
    expect(
      getPoolOptions({
        url: SUPABASE_TX,
        poolMode: "session",
        isServerless: true,
      }),
    ).toMatchObject({ prepare: true });
  });
});
