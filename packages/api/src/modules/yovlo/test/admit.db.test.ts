import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Against a real, throwaway Postgres (TEST_DATABASE_URL, migrated; CI starts
 * one): concurrent requests from separate connections, like separate server
 * instances. Never the app's DATABASE_URL: the sweep deletes other users'
 * expired rows. Skipped when unset; modules load only when it runs.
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

describe.skipIf(!hasDb)("admitDraft on the database", () => {
  const userId = `yovlo-limit-test-${Date.now()}`;
  const clockUserId = `${userId}-clock`;
  const limits = [{ window: 10 * 60_000, max: 5 }];

  beforeAll(async () => {
    const { db, user } = await load();
    await db.insert(user).values(
      [userId, clockUserId].map((id) => ({
        id,
        name: "limit test",
        email: `${id}@example.test`,
      })),
    );
  });

  afterAll(async () => {
    const { db, inArray, user } = await load();
    await db.delete(user).where(inArray(user.id, [userId, clockUserId]));
  });

  it("admits exactly the cap under 20 overlapping requests", async () => {
    const { admitDraft } = await load();
    const now = new Date();
    const results = await Promise.all(
      Array.from({ length: 20 }, () => admitDraft(userId, limits, now)),
    );
    expect(results.filter(Boolean)).toHaveLength(5);
    // Refusals leave no rows: only the 5 admitted drafts are stored.
    const { db, eq, yovloDraftCall } = await load();
    const rows = await db
      .select()
      .from(yovloDraftCall)
      .where(eq(yovloDraftCall.userId, userId));
    expect(rows).toHaveLength(5);
  });

  it("uses the database clock when no time is given", async () => {
    const { admitDraft } = await load();
    // Fill this user's quota at the app's "now", then ask with no time: the
    // database clock (seconds later at most) is still inside the window.
    const now = new Date();
    for (let i = 0; i < 5; i++) await admitDraft(clockUserId, limits, now);
    expect(await admitDraft(clockUserId, limits)).toBe(false);
  });

  it("does not charge refused requests", async () => {
    const { admitDraft } = await load();
    // 10 minutes on, the first 5 have left the window: exactly 5 fit again,
    // however many refused tries came before.
    const later = new Date(Date.now() + 10 * 60_000 + 1000);
    const results = await Promise.all(
      Array.from({ length: 12 }, () => admitDraft(userId, limits, later)),
    );
    expect(results.filter(Boolean)).toHaveLength(5);
  });

  it("clears expired rows of users who stopped drafting", async () => {
    const { admitDraft, and, db, eq, yovloDraftCall } = await load();
    // Older than anything real: the oldest-first sweep reaches it whatever
    // else the database holds.
    const old = new Date("2000-01-01T00:00:00Z");
    await db.insert(yovloDraftCall).values({ userId, at: old });
    // Another user's draft sweeps it.
    await admitDraft(clockUserId, [{ window: 10 * 60_000, max: 1000 }]);
    const exact = await db
      .select()
      .from(yovloDraftCall)
      .where(
        and(eq(yovloDraftCall.userId, userId), eq(yovloDraftCall.at, old)),
      );
    expect(exact).toHaveLength(0);
  });

  it("refuses past the real monthly cap, counting drafts up to 30 days old", async () => {
    const { admitDraft, db, eq, yovloDraftCall, user } = await load();
    const { LIMITS } = await import("../limits");
    const monthUserId = `${userId}-month`;
    await db.insert(user).values({
      id: monthUserId,
      name: "limit test",
      email: `${monthUserId}@example.test`,
    });
    const DAY = 24 * 60 * 60_000;
    const monthly = LIMITS.find((limit) => limit.window === 30 * DAY);
    const max = monthly?.max ?? 0;
    const now = Date.now();
    // Spread over days 2..29 back: under the daily and burst caps, but the
    // month is full.
    await db.insert(yovloDraftCall).values(
      Array.from({ length: max }, (_, i) => ({
        userId: monthUserId,
        at: new Date(now - 2 * DAY - Math.floor((i * 27 * DAY) / max)),
      })),
    );
    const admitted = await admitDraft(monthUserId, LIMITS);
    await db.delete(user).where(eq(user.id, monthUserId));
    expect(admitted).toBe(false);
  });

  it("never fails a draft when two users are admitted at once", async () => {
    const { admitDraft, db, yovloDraftCall } = await load();
    // Past the 30-day retention, so the sweep races the per-user delete.
    const old = new Date(Date.now() - 31 * 24 * 60 * 60_000);
    await db
      .insert(yovloDraftCall)
      .values(
        [userId, clockUserId].flatMap((id) =>
          Array.from({ length: 5 }, () => ({ userId: id, at: old })),
        ),
      );
    const wide = [{ window: 10 * 60_000, max: 1000 }];
    const results = await Promise.allSettled(
      Array.from({ length: 20 }, (_, i) =>
        admitDraft(i % 2 ? userId : clockUserId, wide),
      ),
    );
    expect(results.every((r) => r.status === "fulfilled" && r.value)).toBe(
      true,
    );
  });
});
