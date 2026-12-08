import { inArray, sql } from "@workspace/db";
import { waitlist, waitlistAttempt } from "@workspace/db/schema";
import { db } from "@workspace/db/server";

/** Signups per client per fixed window. */
export const WAITLIST_LIMIT = { windowSecs: 10 * 60, max: 5 } as const;

/** Stale clients' rows removed per signup. */
const EXPIRED_BATCH = 100;

/** Already on the list is fine: the caller can't tell (no enumeration). */
export const addToWaitlist = (email: string) =>
  db
    .insert(waitlist)
    .values({ email: email.trim().toLowerCase() })
    .onConflictDoNothing({ target: waitlist.email });

/**
 * Count one signup for this client and say whether it fits the window.
 * A single upsert, so concurrent requests on any instance can't overshoot;
 * the window restarts once the old one has passed (database clock).
 */
export const admitWaitlistAttempt = async (key: string) => {
  const expired = sql`"waitlist_attempt"."window_start" < now() - make_interval(secs => ${WAITLIST_LIMIT.windowSecs})`;
  const [row] = await db
    .insert(waitlistAttempt)
    .values({ key })
    .onConflictDoUpdate({
      target: waitlistAttempt.key,
      set: {
        count: sql`case when ${expired} then 1 else "waitlist_attempt"."count" + 1 end`,
        windowStart: sql`case when ${expired} then now() else "waitlist_attempt"."window_start" end`,
      },
    })
    .returning({ count: waitlistAttempt.count });
  await sweepExpired().catch(() => undefined);
  return (row?.count ?? Infinity) <= WAITLIST_LIMIT.max;
};

/** Clients whose window passed long ago, a batch at a time, never blocking. */
const sweepExpired = () =>
  db.delete(waitlistAttempt).where(
    inArray(
      waitlistAttempt.key,
      db
        .select({ key: waitlistAttempt.key })
        .from(waitlistAttempt)
        .where(sql`${waitlistAttempt.windowStart} < now() - interval '1 day'`)
        .limit(EXPIRED_BATCH)
        .for("update", { skipLocked: true }),
    ),
  );
