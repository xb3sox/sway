import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Against a real Postgres (DATABASE_URL, migrated): concurrent requests
 * from separate connections, like separate server instances. Skipped when
 * no database is configured; modules load only when it runs.
 */
const hasDb = !!process.env.DATABASE_URL;

const load = async () => ({
  ...(await import("@workspace/db")),
  ...(await import("@workspace/db/schema")),
  ...(await import("@workspace/db/server")),
  ...(await import("../queries")),
});

describe.skipIf(!hasDb)("admitDraft on the database", () => {
  const userId = `sway-limit-test-${Date.now()}`;
  const limits = [{ window: 10 * 60_000, max: 5 }];

  beforeAll(async () => {
    const { db, user } = await load();
    await db.insert(user).values({
      id: userId,
      name: "limit test",
      email: `${userId}@example.test`,
    });
  });

  afterAll(async () => {
    const { db, eq, user } = await load();
    await db.delete(user).where(eq(user.id, userId));
  });

  it("admits exactly the cap under 20 overlapping requests", async () => {
    const { admitDraft } = await load();
    const now = new Date();
    const results = await Promise.all(
      Array.from({ length: 20 }, () => admitDraft(userId, limits, now)),
    );
    expect(results.filter(Boolean)).toHaveLength(5);
    // Refusals leave no rows: only the 5 admitted drafts are stored.
    const { db, eq, swayDraftCall } = await load();
    const rows = await db
      .select()
      .from(swayDraftCall)
      .where(eq(swayDraftCall.userId, userId));
    expect(rows).toHaveLength(5);
  });

  it("uses the database clock when no time is given", async () => {
    const { admitDraft } = await load();
    // Still inside the window of the 5 above: refused.
    expect(await admitDraft(userId, limits)).toBe(false);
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
});
