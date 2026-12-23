import { lt } from "@workspace/db";
import { verification } from "@workspace/db/schema";
import { db } from "@workspace/db/server";

/**
 * True at most once per interval for a key, so our emails can't be used to
 * flood someone's inbox. One upsert, so concurrent requests can't both win;
 * Better Auth clears expired rows of this table.
 */
export const claimEmail = async (key: string, intervalMs: number) => {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + intervalMs);

  const claimed = await db
    .insert(verification)
    .values({ id: key, identifier: key, value: "sent", expiresAt })
    .onConflictDoUpdate({
      target: verification.id,
      set: { expiresAt },
      setWhere: lt(verification.expiresAt, now),
    })
    .returning({ id: verification.id });

  return claimed.length > 0;
};
