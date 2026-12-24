import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { HttpException } from "@workspace/shared/utils";

/**
 * The allowance against a real, throwaway Postgres (TEST_DATABASE_URL, as in
 * admit.db.test.ts). The AI is faked. Skipped when unset.
 */
const testDatabase = process.env.TEST_DATABASE_URL;
if (testDatabase) process.env.DATABASE_URL = testDatabase;

const mocks = vi.hoisted(() => ({
  userId: "",
  generateText: vi.fn<() => Promise<{ text: string }>>(),
}));

vi.mock("@workspace/monitoring-web/server", () => ({
  captureException: () => undefined,
}));
vi.mock("../../../env", () => ({ env: {} }));
vi.mock("../../../middleware", () => ({
  enforceAuth: async (
    c: { set: (key: string, value: unknown) => void },
    next: () => Promise<void>,
  ) => {
    c.set("user", { id: mocks.userId });
    await next();
  },
  validate: zValidator,
}));
vi.mock("@workspace/billing/server", () => ({
  getCustomersWithPurchasesByReferenceId: () => Promise.resolve([]),
}));
vi.mock("@workspace/billing", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/billing")>()),
  getActivePlan: () => "premium",
}));
vi.mock("@ai-sdk/openai", () => ({ openai: { responses: () => "model" } }));
vi.mock("ai", () => ({ generateText: mocks.generateText }));

const load = async () => ({
  ...(await import("@workspace/db")),
  ...(await import("@workspace/db/schema")),
  ...(await import("@workspace/db/server")),
  ...(await import("../queries")),
  ...(await import("../limits")),
});

describe.skipIf(!testDatabase)("our outage and the allowance", () => {
  const prefix = `yovlo-outage-test-${Date.now()}`;
  const ids = ["failed", "ceiling", "parallel"].map((id) => `${prefix}-${id}`);
  const [failed = "", ceiling = "", parallel = ""] = ids;
  let app: Hono;

  beforeAll(async () => {
    const { db, user } = await load();
    await db
      .insert(user)
      .values(
        ids.map((id) => ({ id, name: "test", email: `${id}@example.test` })),
      );
    const { yovloRouter } = await import("../router");
    app = new Hono()
      .route("/yovlo", yovloRouter)
      .onError((error, c) =>
        c.json(
          {},
          error instanceof HttpException ? (error.status as 429 | 503) : 500,
        ),
      );
  });

  afterAll(async () => {
    const { db, inArray, user } = await load();
    await db.delete(user).where(inArray(user.id, ids));
  });

  const draftAs = async (userId: string) => {
    mocks.userId = userId;
    const response = await app.request("/yovlo/draft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ system: "s", prompt: "p" }),
    });
    return response.status;
  };

  const counted = async (userId: string) => {
    const { db, eq, yovloDraftCall } = await load();
    const rows = await db
      .select()
      .from(yovloDraftCall)
      .where(eq(yovloDraftCall.userId, userId));
    return rows.length;
  };

  it("leaves the count unchanged after a failed draft", async () => {
    mocks.generateText.mockResolvedValueOnce({ text: "hey" });
    expect(await draftAs(failed)).toBe(200);
    mocks.generateText.mockRejectedValue(new Error("down"));

    expect(await draftAs(failed)).toBe(503);

    expect(await counted(failed)).toBe(1);
  });

  it("stops calling the provider at the failure ceiling", async () => {
    const { FAILED_DRAFTS } = await load();
    mocks.generateText.mockReset().mockRejectedValue(new Error("down"));

    for (let i = 0; i < FAILED_DRAFTS.max + 3; i++) {
      expect(await draftAs(ceiling)).toBe(503);
    }

    expect(mocks.generateText).toHaveBeenCalledTimes(FAILED_DRAFTS.max);
    expect(await counted(ceiling)).toBe(0);
  });

  it("stops 20 parallel requests at the limit", async () => {
    const { admitDraft, releaseDraft } = await load();
    const limits = [{ window: 10 * 60_000, max: 5 }];
    const all = () =>
      Promise.all(
        Array.from({ length: 20 }, () => admitDraft(parallel, limits)),
      );

    const first = (await all()).filter((id) => id !== false);
    expect(first).toHaveLength(5);

    // Two given back: exactly two fit again.
    await Promise.all(first.slice(0, 2).map((id) => releaseDraft(id)));
    expect((await all()).filter(Boolean)).toHaveLength(2);
    expect(await counted(parallel)).toBe(5);
  });
});
