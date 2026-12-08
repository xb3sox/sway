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
  const run = Date.now();
  const email = `waitlist-test-${run}@example.test`;
  const key = `waitlist-test-${run}`;

  afterAll(async () => {
    const { db, eq, waitlist, waitlistAttempt } = await load();
    await db.delete(waitlist).where(eq(waitlist.email, email));
    await db.delete(waitlistAttempt).where(eq(waitlistAttempt.key, key));
  });

  it("stores an email once, however often it is sent", async () => {
    const { addToWaitlist, db, eq, waitlist } = await load();
    await addToWaitlist(email);
    await addToWaitlist(email);
    const rows = await db
      .select()
      .from(waitlist)
      .where(eq(waitlist.email, email));
    expect(rows).toHaveLength(1);
  });

  it("admits exactly the cap under overlapping attempts", async () => {
    const { admitWaitlistAttempt } = await load();
    const limit = { window: 10 * 60_000, max: 3 };
    const now = new Date();
    const results = await Promise.all(
      Array.from({ length: 10 }, () => admitWaitlistAttempt(key, limit, now)),
    );
    expect(results.filter(Boolean)).toHaveLength(3);
    // Past the window, the key is admitted again.
    const later = new Date(now.getTime() + limit.window + 1);
    expect(await admitWaitlistAttempt(key, limit, later)).toBe(true);
  });
});
