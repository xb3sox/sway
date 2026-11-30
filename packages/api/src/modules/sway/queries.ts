import { and, eq, gte, lt, sql } from "@workspace/db";
import { swayDraftCall, swaySnapshot } from "@workspace/db/schema";
import { db } from "@workspace/db/server";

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
export const admitDraft = (
  userId: string,
  limits: readonly DraftLimit[],
  at?: Date,
) =>
  db.transaction(async (tx) => {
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
    if (
      !fitsLimits(
        past.map((row) => row.at),
        limits,
        now,
      )
    )
      return false;
    await tx.insert(swayDraftCall).values({ userId, at: now });
    return true;
  });
