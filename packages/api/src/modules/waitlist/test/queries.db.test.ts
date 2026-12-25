import { afterAll, beforeAll, describe, expect, it } from "vitest";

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

  const emails = [email, `old-${email}`, `recent-${email}`, `gone-${email}`];

  // The first import takes seconds on a busy machine: not a test's time.
  beforeAll(async () => {
    await load();
  });

  afterAll(async () => {
    const { db, inArray, waitlist, waitlistAttempt } = await load();
    await db.delete(waitlist).where(inArray(waitlist.email, emails));
    await db
      .delete(waitlistAttempt)
      .where(inArray(waitlistAttempt.key, [key, `${key}-sweep`]));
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

  it("stores the reader's language, and keeps it when none is sent", async () => {
    const { addToWaitlist, db, eq, waitlist } = await load();
    const read = async () =>
      (await db.select().from(waitlist).where(eq(waitlist.email, email)))[0];
    await addToWaitlist(email, "ar");
    expect((await read())?.locale).toBe("ar");
    await addToWaitlist(email, null);
    expect((await read())?.locale).toBe("ar");
  });

  it("unsubscribes only the entry that owns the token", async () => {
    const { addToWaitlist, db, eq, removeFromWaitlist, waitlist } =
      await load();
    const gone = `gone-${email}`;
    await addToWaitlist(gone);
    const [row] = await db
      .select()
      .from(waitlist)
      .where(eq(waitlist.email, gone));
    await removeFromWaitlist(crypto.randomUUID());
    expect(
      await db.select().from(waitlist).where(eq(waitlist.email, gone)),
    ).toHaveLength(1);
    await removeFromWaitlist(row!.unsubscribeToken);
    expect(
      await db.select().from(waitlist).where(eq(waitlist.email, gone)),
    ).toHaveLength(0);
    expect(
      await db.select().from(waitlist).where(eq(waitlist.email, email)),
    ).toHaveLength(1);
  });

  it("deletes entries past the retention period on the signup sweep", async () => {
    const {
      addToWaitlist,
      admitWaitlistAttempt,
      db,
      eq,
      sql,
      waitlist,
      WAITLIST_RETENTION_MONTHS,
    } = await load();
    const old = `old-${email}`;
    const recent = `recent-${email}`;
    await addToWaitlist(old);
    await addToWaitlist(recent);
    const age = (address: string, months: number) =>
      db
        .update(waitlist)
        .set({ createdAt: sql`now() - make_interval(months => ${months})` })
        .where(eq(waitlist.email, address));
    await age(old, WAITLIST_RETENTION_MONTHS + 1);
    await age(recent, WAITLIST_RETENTION_MONTHS - 1);
    await admitWaitlistAttempt(`${key}-sweep`);
    expect(
      await db.select().from(waitlist).where(eq(waitlist.email, old)),
    ).toHaveLength(0);
    expect(
      await db.select().from(waitlist).where(eq(waitlist.email, recent)),
    ).toHaveLength(1);
  });

  it("deletes clients' rows after a day in the daily run", async () => {
    const { db, deleteExpiredAttempts, inArray, sql, waitlistAttempt } =
      await load();
    const keys = [`${key}-sweep`, key];
    await db.delete(waitlistAttempt).where(inArray(waitlistAttempt.key, keys));
    await db.insert(waitlistAttempt).values([
      { key: keys[0]!, windowStart: sql`now() - interval '25 hours'` },
      { key: keys[1]!, windowStart: sql`now() - interval '23 hours'` },
    ]);
    await deleteExpiredAttempts();
    expect(
      await db
        .select({ key: waitlistAttempt.key })
        .from(waitlistAttempt)
        .where(inArray(waitlistAttempt.key, keys)),
    ).toEqual([{ key }]);
  });

  it("deletes every expired entry, not only one batch", async () => {
    const { db, deleteExpiredWaitlist, like, sql, waitlist } = await load();
    const old = `bulk-%-${email}`;
    await db.insert(waitlist).values(
      Array.from({ length: 150 }, (_, i) => ({
        email: `bulk-${i}-${email}`,
        createdAt: sql`now() - make_interval(years => 2)`,
      })),
    );
    await deleteExpiredWaitlist();
    expect(
      await db.select().from(waitlist).where(like(waitlist.email, old)),
    ).toHaveLength(0);
  });

  it("lists entries for the export", async () => {
    const { listWaitlist } = await load();
    const row = (await listWaitlist()).find((entry) => entry.email === email);
    expect(row).toMatchObject({
      locale: "ar",
      unsubscribeToken: expect.any(String),
    });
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
