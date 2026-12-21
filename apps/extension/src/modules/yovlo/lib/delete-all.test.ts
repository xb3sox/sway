import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { storage as browserStorage } from "wxt/utils/storage";

import { storage } from "./storage";
import { deleteAllData } from "./sync";

const { remove } = vi.hoisted(() => ({
  remove: vi.fn<() => Promise<Response>>(),
}));
// The cloud API, mocked: tests never call the real server.
vi.mock("~/lib/api", () => ({ api: { yovlo: { sync: { $delete: remove } } } }));
vi.mock("./account", () => ({ useAccount: () => ({}) }));
vi.mock("./hooks", () => ({}));
// The panel runs Delete all: an extension page, not the Tinder tab.
vi.mock("./secrets", () => import("./secrets.fake"));
// Wipe goes through the background's queue: run it in place.
vi.mock("./outbox", async (original) => {
  const actual = await original<typeof import("./outbox")>();
  return { ...actual, outboxOp: actual.runOutboxOp };
});

const USER = "user-1";
const pending = () =>
  browserStorage.getItem<string>("local:cloudDeletePending");

describe("delete all data", () => {
  beforeEach(async () => {
    fakeBrowser.reset();
    remove.mockReset();
    remove.mockResolvedValue(Response.json({ success: true }));
    await storage.setSettings({ cloudSync: true });
  });

  it("signed in: wipes the device and deletes the cloud copy", async () => {
    // The wipe lands before the cloud delete is sent.
    remove.mockImplementation(async () => {
      expect((await storage.getSettings()).cloudSync).toBe(false);
      return Response.json({ success: true });
    });
    await expect(deleteAllData(USER)).resolves.toBe(true);
    expect(remove).toHaveBeenCalledTimes(1);
    expect(await pending()).toBeNull();
    expect((await storage.getSettings()).cloudSync).toBe(false);
  });

  it("signed out: wipes the device only", async () => {
    await expect(deleteAllData(null)).resolves.toBe(true);
    expect(remove).not.toHaveBeenCalled();
    expect(await pending()).toBeNull();
    expect((await storage.getSettings()).cloudSync).toBe(false);
  });

  it("a failed cloud delete still wipes the device", async () => {
    remove.mockRejectedValue(new Error("offline"));
    await expect(deleteAllData(USER)).resolves.toBe(false);
    // Kept past the wipe, so the panel retries it for this account.
    expect(await pending()).toBe(USER);
    expect((await storage.getSettings()).cloudSync).toBe(false);
  });

  it("a rejected cloud delete (401) reports failure", async () => {
    remove.mockResolvedValue(
      Response.json({ message: "Unauthorized" }, { status: 401 }),
    );
    await expect(deleteAllData(USER)).resolves.toBe(false);
  });
});
