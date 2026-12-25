import { and, eq, gt, gte, inArray, isNotNull, lt, sql } from "@workspace/db";
import {
  user,
  waitlistAttempt,
  yovloDraftCall,
  yovloFreeDraft,
  yovloSnapshot,
} from "@workspace/db/schema";
import { db } from "@workspace/db/server";

import { FAILED_DRAFTS, FREE_DRAFTS, LIMITS } from "./limits";

import type { YovloSyncInput } from "../../schema";

export const getYovloSnapshot = async (userId: string) =>
  (
    await db
      .select()
      .from(yovloSnapshot)
      .where(eq(yovloSnapshot.userId, userId))
      .limit(1)
  )[0] ?? null;

/** Last write wins: the extension always sends its full local copy. */
export const saveYovloSnapshot = (userId: string, data: YovloSyncInput) => {
  const values = { ...data, syncedAt: new Date() };
  return db
    .insert(yovloSnapshot)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: yovloSnapshot.userId, set: values });
};

export const deleteYovloSnapshot = (userId: string) =>
  db.delete(yovloSnapshot).where(eq(yovloSnapshot.userId, userId));

export interface DraftLimit {
  /** Rolling window length in ms. */
  window: number;
  max: number;
}

/** Whether one more draft fits every rolling window, given past draft times. */
export const fitsLimits = (
  past: Date[],
  limits: readonly DraftLimit[],
  now: Date,
) =>
  limits.every(
    (limit) =>
      past.filter((at) => now.getTime() - at.getTime() < limit.window).length <
      limit.max,
  );

/** Expired rows of other users removed per admission. */
const EXPIRED_BATCH = 100;

/** Rows older than this are past every window (the monthly cap). */
const RETENTION_MS = Math.max(...LIMITS.map((limit) => limit.window));

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** The database's current time (epoch ms), the one clock all instances share. */
const databaseNow = async (tx: Tx) => {
  const [row] = await tx.execute<{ ms: string | number }>(
    sql`select extract(epoch from clock_timestamp()) * 1000 as ms`,
  );
  return new Date(Math.floor(Number(row?.ms)));
};

/** One draft decision at a time per user, on every server instance. */
const lockDrafts = (tx: Tx, userId: string) =>
  tx.execute(
    sql`select pg_advisory_xact_lock(hashtext(${"yovlo_draft:" + userId}))`,
  );

/**
 * Admit one cloud draft or refuse it, atomically for this user on every
 * server instance: a per-user advisory lock serializes the check and the
 * insert. A refused draft is not recorded, so it spends no allowance.
 * Time is the database's clock, read after the lock, so instance clocks
 * never disagree (`at` is for tests). Returns the reservation's id, which
 * `releaseDraft` gives back, or false.
 */
export const admitDraft = async (
  userId: string,
  limits: readonly DraftLimit[],
  at?: Date,
) => {
  const admitted = await db.transaction(async (tx) => {
    await lockDrafts(tx, userId);
    const now = at ?? (await databaseNow(tx));
    const longest = Math.max(...limits.map((limit) => limit.window));
    const since = new Date(now.getTime() - longest);
    await tx
      .delete(yovloDraftCall)
      .where(
        and(eq(yovloDraftCall.userId, userId), lt(yovloDraftCall.at, since)),
      );
    const past = await tx
      .select({ at: yovloDraftCall.at })
      .from(yovloDraftCall)
      .where(
        and(eq(yovloDraftCall.userId, userId), gte(yovloDraftCall.at, since)),
      );
    const fits = fitsLimits(
      past.map((row) => row.at),
      limits,
      now,
    );
    if (!fits) return false;
    const [row] = await tx
      .insert(yovloDraftCall)
      .values({ userId, at: now })
      .returning({ id: yovloDraftCall.id });
    return row?.id ?? false;
  });
  await sweepExpired().catch(() => undefined);
  return admitted;
};

/** Give one reserved draft back: it failed on our side. */
export const releaseDraft = (id: number) =>
  db.delete(yovloDraftCall).where(eq(yovloDraftCall.id, id));

/**
 * Whether the account has a free draft left: "used" when all are gone,
 * "busy" when drafts being written may take the last ones (or the last tries),
 * "paused" when too many tries failed today.
 */
export const fitsFreeDrafts = (
  rows: { reservedUntil: Date | null }[],
  now: Date,
): "fits" | "used" | "busy" | "paused" => {
  const used = rows.filter((row) => row.reservedUntil === null).length;
  if (used >= FREE_DRAFTS.total) return "used";
  const ages = rows.flatMap(({ reservedUntil }) =>
    reservedUntil ? [now.getTime() - reservedUntil.getTime()] : [],
  );
  const held = ages.filter((age) => age < 0).length;
  const tries = ages.filter((age) => age < FREE_DRAFTS.tries.window).length;
  if (tries - held >= FREE_DRAFTS.tries.max) return "paused";
  return used + held >= FREE_DRAFTS.total || tries >= FREE_DRAFTS.tries.max
    ? "busy"
    : "fits";
};

/** Read from the table, not the session, which can be minutes old. */
const mayDraftFree = async (tx: Tx | typeof db, userId: string) => {
  const [row] = await tx
    .select({ isVerified: user.emailVerified, isBanned: user.banned })
    .from(user)
    .where(eq(user.id, userId));
  return !!row?.isVerified && !row.isBanned;
};

const freeRows = (tx: Tx | typeof db, userId: string) =>
  tx
    .select({ reservedUntil: yovloFreeDraft.reservedUntil })
    .from(yovloFreeDraft)
    .where(eq(yovloFreeDraft.userId, userId));

/** The used ones, not those held: a held one may come back. */
const leftOf = (rows: { reservedUntil: Date | null }[]) =>
  Math.max(
    0,
    FREE_DRAFTS.total - rows.filter((row) => row.reservedUntil === null).length,
  );

/** Free drafts left, or null for an account that gets none. */
export const freeDraftsLeft = async (userId: string) =>
  (await mayDraftFree(db, userId)) ? leftOf(await freeRows(db, userId)) : null;

/**
 * Hold one free draft while the AI writes it: returns the hold's id, or why
 * not. `countFreeDraft` counts it, `dropFreeDraft` and `releaseFreeDraft` give it
 * back; if the server dies before that, the hold runs out by itself. (`at` is for tests.)
 */
export const holdFreeDraft = (userId: string, at?: Date) =>
  db.transaction(async (tx) => {
    await lockDrafts(tx, userId);
    if (!(await mayDraftFree(tx, userId))) return "used";
    const now = at ?? (await databaseNow(tx));
    // Null (used) never matches: only tries older than their window go.
    await tx
      .delete(yovloFreeDraft)
      .where(
        and(
          eq(yovloFreeDraft.userId, userId),
          lt(
            yovloFreeDraft.reservedUntil,
            new Date(now.getTime() - FREE_DRAFTS.tries.window),
          ),
        ),
      );
    const answer = fitsFreeDrafts(await freeRows(tx, userId), now);
    if (answer !== "fits") return answer;
    const [row] = await tx
      .insert(yovloFreeDraft)
      .values({
        userId,
        reservedUntil: new Date(now.getTime() + FREE_DRAFTS.hold),
      })
      .returning({ id: yovloFreeDraft.id });
    return row?.id ?? "busy";
  });

/**
 * Count a held draft, just before its answer goes out. Returns how many are
 * left, or null when the hold is over: someone else may have it, so the
 * answer must not go out.
 */
export const countFreeDraft = (userId: string, id: number, at?: Date) =>
  db.transaction(async (tx) => {
    await lockDrafts(tx, userId);
    const now = at ?? (await databaseNow(tx));
    const [row] = await tx
      .update(yovloFreeDraft)
      .set({ reservedUntil: null })
      .where(
        and(eq(yovloFreeDraft.id, id), gt(yovloFreeDraft.reservedUntil, now)),
      )
      .returning({ id: yovloFreeDraft.id });
    return row ? leftOf(await freeRows(tx, userId)) : null;
  });

/** Give a held draft back: the hold ends now, and counts as a failed try. */
export const dropFreeDraft = (id: number) =>
  db
    .update(yovloFreeDraft)
    .set({ reservedUntil: sql`clock_timestamp() at time zone 'utc'` })
    .where(
      and(eq(yovloFreeDraft.id, id), isNotNull(yovloFreeDraft.reservedUntil)),
    );

/** The same after a call that cost us nothing (`isNotBilled`): not even a try. */
export const releaseFreeDraft = (id: number) =>
  db
    .delete(yovloFreeDraft)
    .where(
      and(eq(yovloFreeDraft.id, id), isNotNull(yovloFreeDraft.reservedUntil)),
    );

/**
 * Failed drafts share the waitlist's counter table (a key and a fixed
 * window), under a hash so no user id outlives its account there.
 */
const failureKey = async (userId: string) => {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`yovlo-failed-draft:${userId}`),
  );
  return Buffer.from(digest).toString("hex");
};

const windowOver = sql`"waitlist_attempt"."window_start" < now() - make_interval(secs => ${FAILED_DRAFTS.window / 1000})`;

export const countFailure = async (userId: string) => {
  await db
    .insert(waitlistAttempt)
    .values({ key: await failureKey(userId) })
    .onConflictDoUpdate({
      target: waitlistAttempt.key,
      set: {
        count: sql`case when ${windowOver} then 1 else "waitlist_attempt"."count" + 1 end`,
        windowStart: sql`case when ${windowOver} then now() else "waitlist_attempt"."window_start" end`,
      },
    });
};

export const tooManyFailures = async (userId: string) => {
  const [row] = await db
    .select({ count: waitlistAttempt.count })
    .from(waitlistAttempt)
    .where(
      and(
        eq(waitlistAttempt.key, await failureKey(userId)),
        sql`not (${windowOver})`,
      ),
    );
  return (row?.count ?? 0) >= FAILED_DRAFTS.max;
};

/**
 * Other users' expired rows, a batch at a time, so users who stop drafting
 * leave nothing behind. Outside the admission transaction and skipping
 * rows another transaction holds, so it never blocks or deadlocks a draft.
 * Only rows past the longest real window (30 days) by the database's own
 * clock go, whatever time or limits a caller (or a test) passes.
 */
const sweepExpired = () =>
  db.delete(yovloDraftCall).where(
    inArray(
      yovloDraftCall.id,
      db
        .select({ id: yovloDraftCall.id })
        .from(yovloDraftCall)
        .where(
          lt(
            yovloDraftCall.at,
            sql`(now() at time zone 'utc') - make_interval(secs => ${RETENTION_MS / 1000})`,
          ),
        )
        // Oldest first (the `at` index), so every row goes in a bounded order.
        .orderBy(yovloDraftCall.at)
        .limit(EXPIRED_BATCH)
        .for("update", { skipLocked: true }),
    ),
  );
