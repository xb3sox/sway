import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { storage } from "./storage";
import { deleteAllData } from "./sync";

const { remove } = vi.hoisted(() => ({
  remove: vi.fn<() => Promise<Response>>(),
}));
// The cloud API, mocked: tests never call the real server.
vi.mock("~/lib/api", () => ({ api: { sway: { sync: { $delete: remove } } } }));
vi.mock("./account", () => ({ useAccount: () => ({}) }));
vi.mock("./hooks", () => ({}));
// Wipe goes through the background's queue: run it in place.
vi.mock("./outbox", async (original) => {
  const actual = await original<typeof import("./outbox")>();
  return { ...actual, outboxOp: actual.runOutboxOp };
});

describe("delete all data", () => {
  beforeEach(async () => {
    fakeBrowser.reset();
    remove.mockReset();
    remove.mockResolvedValue(Response.json({ success: true }));
    await storage.setSettings({ cloudSync: true });
  });

  it("signed in: wipes the device and deletes the cloud copy", async () => {
    await deleteAllData(true);
    expect(remove).toHaveBeenCalledTimes(1);
    expect((await storage.getSettings()).cloudSync).toBe(false);
  });

  it("signed out: wipes the device only", async () => {
    await deleteAllData(false);
    expect(remove).not.toHaveBeenCalled();
    expect((await storage.getSettings()).cloudSync).toBe(false);
  });

  it("a failed cloud delete still wipes the device", async () => {
    remove.mockRejectedValue(new Error("offline"));
    await expect(deleteAllData(true)).resolves.toBe(false);
    expect((await storage.getSettings()).cloudSync).toBe(false);
  });
});
