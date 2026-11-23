import { eq } from "@workspace/db";
import { swaySnapshot } from "@workspace/db/schema";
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
