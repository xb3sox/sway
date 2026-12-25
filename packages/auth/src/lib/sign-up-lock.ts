import { drizzleAdapter } from "@better-auth/drizzle-adapter";

import { sql } from "@workspace/db";
import * as schema from "@workspace/db/schema";
import { db } from "@workspace/db/server";

import type { HookContext } from "../hooks/types";

/**
 * One sign-up at a time for an email: the next one sees the finished account,
 * password included, or none. Better Auth stores the two apart, so without
 * this the second could come in between and miss the password it has to drop.
 *
 * The lock lives in the sign-up's own transaction, so a sign-up never holds
 * one connection while it waits for another, and ends with it.
 */
export const queueSignUp = (ctx: HookContext) => {
  const email: unknown = ctx.body?.email;
  if (ctx.path !== "/sign-up/email" || typeof email !== "string") return;

  const { adapter, options } = ctx.context;
  // Better Auth makes this context for one request.
  ctx.context.adapter = {
    ...adapter,
    transaction: (run) =>
      db.transaction(async (tx) => {
        const key = `sign-up:${email.toLowerCase()}`;
        await tx.execute(
          sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`,
        );
        return run(drizzleAdapter(tx, { provider: "pg", schema })(options));
      }),
  };
};
