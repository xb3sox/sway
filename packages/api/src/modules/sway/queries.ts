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

/**
 * Admit one cloud draft or refuse it, atomically for this user on every
 * server instance: a per-user advisory lock serializes the check and the
 * insert. A refused draft is not recorded, so it spends no allowance.
 */
export const admitDraft = (
  userId: string,
  limits: readonly DraftLimit[],
  now = new Date(),
) =>
  db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${"sway_draft:" + userId}))`,
    );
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
