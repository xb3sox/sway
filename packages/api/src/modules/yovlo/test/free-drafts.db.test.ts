import { afterAll, beforeAll, describe, expect, it } from "vitest";

/** Real, throwaway Postgres (TEST_DATABASE_URL), as in admit.db.test.ts. */
const testDatabase = process.env.TEST_DATABASE_URL;
if (testDatabase) process.env.DATABASE_URL = testDatabase;

const load = async () => ({
  ...(await import("@workspace/db")),
  ...(await import("@workspace/db/schema")),
  ...(await import("@workspace/db/server")),
  ...(await import("../queries")),
  ...(await import("../limits")),
});

describe.skipIf(!testDatabase)("free drafts on the database", () => {
  const prefix = `yovlo-free-test-${Date.now()}`;
  const id = (name: string) => `${prefix}-${name}`;
  const people = {
    all: {},
    last: {},
    crash: {},
    late: {},
    rush: {},
    deleted: {},
    unverified: { emailVerified: false },
    banned: { banned: true },
  };

  beforeAll(async () => {
    const { db, user } = await load();
    await db.insert(user).values(
      Object.entries(people).map(([name, more]) => ({
        id: id(name),
        name: "free test",
        email: `${id(name)}@example.test`,
        emailVerified: true,
        ...more,
      })),
    );
  });

  afterAll(async () => {
    const { db, inArray, user } = await load();
    await db.delete(user).where(inArray(user.id, Object.keys(people).map(id)));
  });

  const spend = async (userId: string, count: number) => {
    const { db, yovloFreeDraft } = await load();
    await db
      .insert(yovloFreeDraft)
      .values(Array.from({ length: count }, () => ({ userId })));
  };

  it("gives 20, once: draft 21 is refused", async () => {
    const { freeDraftsLeft, holdFreeDraft, countFreeDraft } = await load();
    const user = id("all");
    expect(await freeDraftsLeft(user)).toBe(20);
    for (let left = 19; left >= 0; left--) {
      const held = await holdFreeDraft(user);
      expect(held).toEqual(expect.any(Number));
      expect(await countFreeDraft(user, Number(held))).toBe(left);
    }
    expect(await holdFreeDraft(user)).toBe("used");
    // For life, whatever time passes.
    const later = new Date(Date.now() + 400 * 24 * 60 * 60_000);
    expect(await holdFreeDraft(user, later)).toBe("used");
    expect(await freeDraftsLeft(user)).toBe(0);
  });

  it("gives draft 20 to one of ten requests at once", async () => {
    const { freeDraftsLeft, holdFreeDraft, countFreeDraft } = await load();
    const user = id("last");
    await spend(user, 19);
    const answers = await Promise.all(
      Array.from({ length: 10 }, () => holdFreeDraft(user)),
    );
    const held = answers.filter((answer) => typeof answer === "number");
    expect(held).toHaveLength(1);
    expect(await countFreeDraft(user, Number(held[0]))).toBe(0);
    // Counted once, however often it is confirmed.
    expect(await countFreeDraft(user, Number(held[0]))).toBeNull();
    expect(await freeDraftsLeft(user)).toBe(0);
  });

  it("frees a crashed draft by itself, and never gives 21", async () => {
    const { FREE_DRAFTS, freeDraftsLeft, holdFreeDraft, countFreeDraft } =
      await load();
    const user = id("crash");
    await spend(user, 19);
    const crashed = await holdFreeDraft(user);
    expect(await holdFreeDraft(user)).toBe("busy");
    const healed = new Date(Date.now() + FREE_DRAFTS.hold + 5000);
    const next = await holdFreeDraft(user, healed);
    expect(next).toEqual(expect.any(Number));
    // The first one wakes up after all: its answer must not go out too.
    expect(await countFreeDraft(user, Number(crashed), healed)).toBeNull();
    expect(await countFreeDraft(user, Number(next), healed)).toBe(0);
    expect(await freeDraftsLeft(user)).toBe(0);
  });

  it("costs nothing when given back, and limits such tries to 30 a day", async () => {
    const { FREE_DRAFTS, dropFreeDraft, freeDraftsLeft, holdFreeDraft } =
      await load();
    const user = id("late");
    for (let i = 0; i < FREE_DRAFTS.tries.max; i++)
      await dropFreeDraft(Number(await holdFreeDraft(user)));
    expect(await freeDraftsLeft(user)).toBe(20);
    expect(await holdFreeDraft(user)).toBe("paused");
    const tomorrow = new Date(Date.now() + FREE_DRAFTS.tries.window + 5000);
    expect(await holdFreeDraft(user, tomorrow)).toEqual(expect.any(Number));
    // Yesterday's tries are gone, not kept.
    const { db, eq, yovloFreeDraft } = await load();
    expect(
      await db
        .select()
        .from(yovloFreeDraft)
        .where(eq(yovloFreeDraft.userId, user)),
    ).toHaveLength(1);
  });

  it("lets ten requests at once start only the tries that are left", async () => {
    const { FREE_DRAFTS, db, holdFreeDraft, yovloFreeDraft } = await load();
    const user = id("rush");
    await db.insert(yovloFreeDraft).values(
      Array.from({ length: FREE_DRAFTS.tries.max - 2 }, () => ({
        userId: user,
        reservedUntil: new Date(Date.now() - 60 * 60_000),
      })),
    );
    const answers = await Promise.all(
      Array.from({ length: 10 }, () => holdFreeDraft(user)),
    );
    expect(answers.filter((one) => typeof one === "number")).toHaveLength(2);
    expect(answers.filter((one) => one === "busy")).toHaveLength(8);
  });

  it.each(["unverified", "banned", "nobody"])(
    "gives none to an account that is %s",
    async (name) => {
      const { freeDraftsLeft, holdFreeDraft } = await load();
      expect(await holdFreeDraft(id(name))).toBe("used");
      expect(await freeDraftsLeft(id(name))).toBeNull();
    },
  );

  it("goes with the account when it is deleted", async () => {
    const { db, eq, user, yovloFreeDraft } = await load();
    await spend(id("deleted"), 3);
    await db.delete(user).where(eq(user.id, id("deleted")));
    expect(
      await db
        .select()
        .from(yovloFreeDraft)
        .where(eq(yovloFreeDraft.userId, id("deleted"))),
    ).toEqual([]);
  });
});
