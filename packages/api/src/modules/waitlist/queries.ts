import { eq, inArray, sql } from "@workspace/db";
import { waitlist, waitlistAttempt } from "@workspace/db/schema";
import { db } from "@workspace/db/server";

/** Signups per client per fixed window. */
export const WAITLIST_LIMIT = { windowSecs: 10 * 60, max: 5 } as const;

/** How long an entry stays on the list, unless its owner leaves first. */
export const WAITLIST_RETENTION_MONTHS = 12;

/** Stale clients' rows removed per signup. */
const EXPIRED_BATCH = 100;

/**
 * Already on the list is fine: the caller can't tell (no enumeration). A
 * repeat signup only updates the language.
 */
export const addToWaitlist = (email: string, locale: string | null = null) =>
  db
    .insert(waitlist)
    .values({ email: email.trim().toLowerCase(), locale })
    .onConflictDoUpdate({
      target: waitlist.email,
      set: { locale: sql`coalesce(excluded."locale", "waitlist"."locale")` },
    });

export const removeFromWaitlist = (token: string) =>
  db.delete(waitlist).where(eq(waitlist.unsubscribeToken, token));

/** What the owner exports, oldest first. */
export const listWaitlist = () =>
  db
    .select({
      email: waitlist.email,
      locale: waitlist.locale,
      unsubscribeToken: waitlist.unsubscribeToken,
      createdAt: waitlist.createdAt,
    })
    .from(waitlist)
    .orderBy(waitlist.createdAt, waitlist.id);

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
  await Promise.all([
    sweepExpired().catch(() => undefined),
    deleteExpiredWaitlist().catch(() => undefined),
  ]);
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

/** The daily run: old clients' rows go even if nobody uses a form again. */
export const deleteExpiredAttempts = () =>
  db
    .delete(waitlistAttempt)
    .where(sql`${waitlistAttempt.windowStart} < now() - interval '1 day'`);

/** Every entry past the retention period: run daily, and on each signup. */
export const deleteExpiredWaitlist = () =>
  db
    .delete(waitlist)
    .where(
      sql`${waitlist.createdAt} < now() - make_interval(months => ${WAITLIST_RETENTION_MONTHS})`,
    );
