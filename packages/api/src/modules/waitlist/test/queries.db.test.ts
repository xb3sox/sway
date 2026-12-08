import { afterAll, describe, expect, it } from "vitest";

/**
 * Against a real, throwaway Postgres (TEST_DATABASE_URL, migrated; CI starts
 * one). Skipped when unset; modules load only when it runs.
 */
const testDatabase = process.env.TEST_DATABASE_URL;
const hasDb = !!testDatabase;
if (testDatabase) process.env.DATABASE_URL = testDatabase;

const load = async () => ({
  ...(await import("@workspace/db")),
  ...(await import("@workspace/db/schema")),
  ...(await import("@workspace/db/server")),
  ...(await import("../queries")),
});

describe.skipIf(!hasDb)("waitlist on the database", () => {
  const stamp = Date.now();
  const email = `waitlist-${stamp}@example.test`;
  const key = `waitlist-test-${stamp}`;

  afterAll(async () => {
    const { db, eq, waitlist, waitlistAttempt } = await load();
    await db.delete(waitlist).where(eq(waitlist.email, email));
    await db.delete(waitlistAttempt).where(eq(waitlistAttempt.key, key));
  });

  it("stores an email once, case-insensitively", async () => {
    const { addToWaitlist, db, eq, waitlist } = await load();
    await addToWaitlist(email.toUpperCase());
    await addToWaitlist(email);
    const rows = await db
      .select()
      .from(waitlist)
      .where(eq(waitlist.email, email));
    expect(rows).toHaveLength(1);
  });

  it("admits up to the cap per window, concurrently", async () => {
    const { admitWaitlistAttempt, WAITLIST_LIMIT } = await load();
    const results = await Promise.all(
      Array.from({ length: WAITLIST_LIMIT.max + 3 }, () =>
        admitWaitlistAttempt(key),
      ),
    );
    expect(results.filter(Boolean)).toHaveLength(WAITLIST_LIMIT.max);
  });

  it("starts a fresh window once the old one has passed", async () => {
    const { admitWaitlistAttempt, db, eq, sql, waitlistAttempt } = await load();
    await db
      .update(waitlistAttempt)
      .set({ windowStart: sql`now() - interval '1 day'` })
      .where(eq(waitlistAttempt.key, key));
    expect(await admitWaitlistAttempt(key)).toBe(true);
  });
});
