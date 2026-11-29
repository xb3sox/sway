import { and, eq, lt, sql } from "@workspace/db";
import { swayDraftUsage, swaySnapshot } from "@workspace/db/schema";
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

/** Old windows are useless once a day has passed. */
const KEEP_MS = 2 * 24 * 60 * 60_000;

/**
 * One more cloud draft in this user's window: an atomic upsert, so
 * concurrent requests on any instance all count. Returns the new count.
 */
export const incrementDraftCount = async (
  userId: string,
  window: string,
  windowStart: Date,
) => {
  const [row] = await db
    .insert(swayDraftUsage)
    .values({ userId, window, windowStart, count: 1 })
    .onConflictDoUpdate({
      target: [
        swayDraftUsage.userId,
        swayDraftUsage.window,
        swayDraftUsage.windowStart,
      ],
      set: { count: sql`${swayDraftUsage.count} + 1` },
    })
    .returning({ count: swayDraftUsage.count });
  await db
    .delete(swayDraftUsage)
    .where(
      and(
        eq(swayDraftUsage.userId, userId),
        lt(
          swayDraftUsage.windowStart,
          new Date(windowStart.getTime() - KEEP_MS),
        ),
      ),
    );
  return row?.count ?? 1;
};
