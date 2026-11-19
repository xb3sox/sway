import { describe, expect, it } from "vitest";

import { HttpException } from "@workspace/shared/utils";

/**
 * DB-backed integration test for the advisory-lock daily-slot reservation —
 * the concurrency guarantee a pure unit test cannot cover.
 *
 * Requires a reachable Postgres. The standard `pnpm test` run has no env and
 * skips this; run it with:
 *   pnpm with-env pnpm -F @workspace/api test
 */
const databaseUrl = process.env.DATABASE_URL;
const hasDb = Boolean(databaseUrl && !databaseUrl.startsWith("<"));

describe.skipIf(!hasDb)("reserveDailySlot", () => {
  it("serializes concurrent reservations and enforces the daily limit", async () => {
    // usage.ts validates env at import time — only load it once a DB exists.
    const { reserveDailySlot } = await import("../usage");
    const { db } = await import("@workspace/db/server");
    const { automationSettings, user } = await import("@workspace/db/schema");
    const { eq } = await import("@workspace/db");

    const [testUser] = await db
      .insert(user)
      .values({
        id: crypto.randomUUID(),
        name: "reservation-test",
        email: `reserve-${Date.now()}-${Math.random().toString(36).slice(2)}@sway.test`,
      })
      .returning();

    if (!testUser) {
      throw new Error("test user insert returned no row");
    }

    try {
      await db
        .insert(automationSettings)
        .values({ userId: testUser.id, dailyLimit: 1 });

      const attempts = await Promise.allSettled(
        Array.from({ length: 4 }, () =>
          reserveDailySlot(testUser.id, "opener"),
        ),
      );

      const fulfilled = attempts.filter((a) => a.status === "fulfilled");
      const rejected = attempts.filter(
        (a): a is PromiseRejectedResult => a.status === "rejected",
      );

      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(3);
      for (const failure of rejected) {
        const reason: unknown = failure.reason;
        expect(reason).toBeInstanceOf(HttpException);
        if (reason instanceof HttpException) {
          expect(reason.status).toBe(429);
        }
      }

      // Other users keep their own budget.
      const [otherUser] = await db
        .insert(user)
        .values({
          id: crypto.randomUUID(),
          name: "reservation-test-2",
          email: `reserve-2-${Date.now()}-${Math.random().toString(36).slice(2)}@sway.test`,
        })
        .returning();

      if (!otherUser) {
        throw new Error("test user insert returned no row");
      }

      try {
        await db
          .insert(automationSettings)
          .values({ userId: otherUser.id, dailyLimit: 1 });
        await expect(
          reserveDailySlot(otherUser.id, "opener"),
        ).resolves.toBeTruthy();
      } finally {
        await db.delete(user).where(eq(user.id, otherUser.id));
      }
    } finally {
      // Cascades automation settings + ai_usage rows.
      await db.delete(user).where(eq(user.id, testUser.id));
    }
  });
});
