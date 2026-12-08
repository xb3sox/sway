import { and, eq, gte, inArray, lt, sql } from "@workspace/db";
import { waitlist, waitlistAttempt } from "@workspace/db/schema";
import { db } from "@workspace/db/server";

/** Signup attempts per client address: rolling window. */
export const WAITLIST_LIMIT = { window: 10 * 60_000, max: 5 } as const;

export interface WaitlistLimit {
  /** Rolling window length in ms. */
  window: number;
  max: number;
}

/** Already on the list is not an error: same answer, no duplicate row. */
export const addToWaitlist = (email: string) =>
  db.insert(waitlist).values({ email }).onConflictDoNothing();

/**
 * Admit one signup attempt for `key` or refuse it, atomically on every
 * server instance (a per-key advisory lock serializes check and insert).
 * Refusals are not recorded. Rows past the window are dropped for this key.
 */
export const admitWaitlistAttempt = async (
  key: string,
  limit: WaitlistLimit = WAITLIST_LIMIT,
  at?: Date,
) => {
  const admitted = await db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${"waitlist:" + key}))`,
    );
    const now = at ?? new Date();
    const since = new Date(now.getTime() - limit.window);
    await tx
      .delete(waitlistAttempt)
      .where(and(eq(waitlistAttempt.key, key), lt(waitlistAttempt.at, since)));
    const [row] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(waitlistAttempt)
      .where(and(eq(waitlistAttempt.key, key), gte(waitlistAttempt.at, since)));
    const fits = (row?.count ?? 0) < limit.max;
    if (fits) await tx.insert(waitlistAttempt).values({ key, at: now });
    return fits;
  });
  await sweepExpired().catch(() => undefined);
  return admitted;
};

/** Expired rows of other keys removed per attempt. */
const EXPIRED_BATCH = 100;

/**
 * Other addresses' expired rows, a batch at a time, outside the admission
 * transaction and skipping locked rows, so it never blocks a signup.
 */
const sweepExpired = () =>
  db.delete(waitlistAttempt).where(
    inArray(
      waitlistAttempt.id,
      db
        .select({ id: waitlistAttempt.id })
        .from(waitlistAttempt)
        .where(
          lt(waitlistAttempt.at, new Date(Date.now() - WAITLIST_LIMIT.window)),
        )
        .orderBy(waitlistAttempt.at)
        .limit(EXPIRED_BATCH)
        .for("update", { skipLocked: true }),
    ),
  );
