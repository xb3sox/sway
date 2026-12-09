import { and, eq, gte, inArray, lt, sql } from "@workspace/db";
import { swayDraftCall, swaySnapshot } from "@workspace/db/schema";
import { db } from "@workspace/db/server";

import { LIMITS } from "./limits";

import type { SwaySyncInput } from "../../schema";

export const getSwaySnapshot = async (userId: string) =>
  (
    await db
      .select()
      .from(swaySnapshot)
      .where(eq(swaySnapshot.userId, userId))
      .limit(1)
  )[0] ?? null;

/** Last write wins: the extension always sends its full local copy. */
export const saveSwaySnapshot = (userId: string, data: SwaySyncInput) => {
  const values = { ...data, syncedAt: new Date() };
  return db
    .insert(swaySnapshot)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: swaySnapshot.userId, set: values });
};

export const deleteSwaySnapshot = (userId: string) =>
  db.delete(swaySnapshot).where(eq(swaySnapshot.userId, userId));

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

/**
 * Admit one cloud draft or refuse it, atomically for this user on every
 * server instance: a per-user advisory lock serializes the check and the
 * insert. A refused draft is not recorded, so it spends no allowance.
 * Time is the database's clock, read after the lock, so instance clocks
 * never disagree (`at` is for tests).
 */
export const admitDraft = async (
  userId: string,
  limits: readonly DraftLimit[],
  at?: Date,
) => {
  const admitted = await db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${"sway_draft:" + userId}))`,
    );
    const now = at ?? (await databaseNow(tx));
    const longest = Math.max(...limits.map((limit) => limit.window));
    const since = new Date(now.getTime() - longest);
    await tx
      .delete(swayDraftCall)
      .where(
        and(eq(swayDraftCall.userId, userId), lt(swayDraftCall.at, since)),
      );
    const past = await tx
      .select({ at: swayDraftCall.at })
      .from(swayDraftCall)
      .where(
        and(eq(swayDraftCall.userId, userId), gte(swayDraftCall.at, since)),
      );
    const fits = fitsLimits(
      past.map((row) => row.at),
      limits,
      now,
    );
    if (fits) await tx.insert(swayDraftCall).values({ userId, at: now });
    return fits;
  });
  await sweepExpired().catch(() => undefined);
  return admitted;
};

/**
 * Other users' expired rows, a batch at a time, so users who stop drafting
 * leave nothing behind. Outside the admission transaction and skipping
 * rows another transaction holds, so it never blocks or deadlocks a draft.
 * Only rows past the longest real window (30 days) by the database's own
 * clock go, whatever time or limits a caller (or a test) passes.
 */
const sweepExpired = () =>
  db.delete(swayDraftCall).where(
    inArray(
      swayDraftCall.id,
      db
        .select({ id: swayDraftCall.id })
        .from(swayDraftCall)
        .where(
          lt(
            swayDraftCall.at,
            sql`(now() at time zone 'utc') - make_interval(secs => ${RETENTION_MS / 1000})`,
          ),
        )
        // Oldest first (the `at` index), so every row goes in a bounded order.
        .orderBy(swayDraftCall.at)
        .limit(EXPIRED_BATCH)
        .for("update", { skipLocked: true }),
    ),
  );
