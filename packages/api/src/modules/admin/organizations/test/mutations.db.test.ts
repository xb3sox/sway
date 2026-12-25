import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

/**
 * Against a real, throwaway Postgres (TEST_DATABASE_URL, migrated; CI starts
 * one). Skipped when unset. The rule itself is tested in packages/auth.
 */
const testDatabase = process.env.TEST_DATABASE_URL;
if (testDatabase) process.env.DATABASE_URL = testDatabase;

const rule = vi.hoisted(() => ({
  hasChargeableSubscription: vi.fn<(id: string) => Promise<boolean>>(),
  getProviderCustomerIds: vi.fn<(id: string) => Promise<string[]>>(),
  endLateSubscriptions: vi.fn<(ids: string[]) => Promise<void>>(),
}));
vi.mock("@workspace/auth/server", () => ({ auth: {}, ...rule }));

const load = async () => ({
  ...(await import("@workspace/db")),
  ...(await import("@workspace/db/schema")),
  ...(await import("@workspace/db/server")),
  ...(await import("../mutations")),
});

describe.skipIf(!testDatabase)("an admin deletes an organization", () => {
  const id = `admin-organization-test-${Date.now()}`;
  let app: Awaited<ReturnType<typeof load>>;

  const exists = async () => {
    const { db, eq, organization } = app;
    const rows = await db
      .select()
      .from(organization)
      .where(eq(organization.id, id));
    return rows.length > 0;
  };

  beforeAll(async () => {
    app = await load();
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    rule.getProviderCustomerIds.mockResolvedValue(["cus_1"]);
    await app.db
      .insert(app.organization)
      .values({ id, name: "Test", slug: id, createdAt: new Date() })
      .onConflictDoNothing();
  });

  afterAll(async () => {
    const { db, eq, organization } = app;
    await db.delete(organization).where(eq(organization.id, id));
  });

  it("is refused while a subscription can still charge", async () => {
    rule.hasChargeableSubscription.mockResolvedValue(true);
    await expect(app.deleteOrganization({ id })).rejects.toMatchObject({
      status: 400,
      code: "organization:error.openSubscription",
    });
    expect(await exists()).toBe(true);
  });

  it("goes otherwise, and what was paid meanwhile ends", async () => {
    rule.hasChargeableSubscription.mockResolvedValue(false);
    rule.endLateSubscriptions.mockImplementation(async () => {
      expect(await exists()).toBe(false);
    });
    await app.deleteOrganization({ id });
    expect(rule.endLateSubscriptions).toHaveBeenCalledWith(["cus_1"]);
  });
});
