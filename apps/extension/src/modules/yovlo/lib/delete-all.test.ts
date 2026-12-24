import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { storage as browserStorage } from "wxt/utils/storage";

import { fakeLocks } from "./locks.fake";
import { storage } from "./storage";
import { deleteAllData } from "./sync";

const { remove, USER } = vi.hoisted(() => ({
  USER: "user-1",
  remove: vi.fn<() => Promise<Response>>(),
}));
// The cloud API, mocked: tests never call the real server.
vi.mock("~/lib/api", () => ({ api: { yovlo: { sync: { $delete: remove } } } }));
vi.mock("~/lib/auth", () => ({
  authClient: { getSession: async () => ({ user: { id: USER } }) },
}));
vi.mock("./account", () => ({ useAccount: () => ({}) }));
vi.mock("./hooks", () => ({}));
// The panel runs Delete all: an extension page, not the Tinder tab.
vi.mock("./secrets", () => import("./secrets.fake"));
// Wipe goes through the background's queue: run it in place.
vi.mock("./outbox", async (original) => {
  const actual = await original<typeof import("./outbox")>();
  return { ...actual, outboxOp: actual.runOutboxOp };
});

const pending = async () =>
  Object.keys(
    (await browserStorage.getItem<object>("local:cloudDeletePending")) ?? {},
  );

describe("delete all data", () => {
  beforeEach(async () => {
    fakeBrowser.reset();
    vi.stubGlobal("navigator", { locks: fakeLocks() });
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
    await expect(deleteAllData(USER)).resolves.toBe("done");
    expect(remove).toHaveBeenCalledTimes(1);
    expect(await pending()).toEqual([]);
    expect((await storage.getSettings()).cloudSync).toBe(false);
  });

  it("signed out: wipes the device only", async () => {
    await storage.setSettings({ cloudSync: false });
    await expect(deleteAllData(null)).resolves.toBe("done");
    expect(remove).not.toHaveBeenCalled();
    expect(await pending()).toEqual([]);
    expect((await storage.getSettings()).cloudSync).toBe(false);
  });

  it("a failed cloud delete still wipes the device", async () => {
    remove.mockRejectedValue(new Error("offline"));
    await expect(deleteAllData(USER)).resolves.toBe("waiting");
    // Kept past the wipe, so the panel retries it for this account.
    expect(await pending()).toEqual([USER]);
    expect((await storage.getSettings()).cloudSync).toBe(false);
  });

  it("a rejected cloud delete (401) reports failure", async () => {
    remove.mockResolvedValue(
      Response.json({ message: "Unauthorized" }, { status: 401 }),
    );
    await expect(deleteAllData(USER)).resolves.toBe("waiting");
  });

  it("signed out: another account's waiting deletion survives the wipe", async () => {
    await browserStorage.setItem("local:cloudDeletePending", { other: 1 });
    await deleteAllData(null);
    expect(remove).not.toHaveBeenCalled();
    expect(await pending()).toEqual(["other"]);
  });

  it("the panel closing mid-wipe doesn't lose the deletion", async () => {
    vi.spyOn(storage, "clearAll").mockRejectedValueOnce(new Error("closed"));
    await expect(deleteAllData(USER)).rejects.toThrow("closed");
    expect(await pending()).toEqual([USER]);
  });

  it("offline or signed out: every known copy waits for its account", async () => {
    await browserStorage.setItem("local:cloudCopies", { a: 1, b: 2 });
    await expect(deleteAllData(null)).resolves.toBe("waiting");
    expect(await pending()).toEqual(["a", "b"]);
  });

  it("synced before copies were remembered: the last known account waits", async () => {
    await browserStorage.setItem("local:cloudAiFor", "a");
    await expect(deleteAllData(null)).resolves.toBe("waiting");
    expect(await pending()).toEqual(["a"]);
  });

  it("synced before, account unknown: says so", async () => {
    await expect(deleteAllData(null)).resolves.toBe("unknown");
    expect(await pending()).toEqual([]);
  });

  it("signed in: another account's copy is never deleted, only named", async () => {
    await browserStorage.setItem("local:cloudCopies", { a: 1 });
    await expect(deleteAllData(USER)).resolves.toBe("unknown");
    expect(remove).toHaveBeenCalledTimes(1);
    expect(await pending()).toEqual([]);
    expect(await browserStorage.getItem("local:cloudCopies")).toEqual({ a: 1 });
  });

  it("signed in: a deletion another account asked for itself still waits", async () => {
    await browserStorage.setItem("local:cloudDeletePending", { a: 1 });
    await expect(deleteAllData(USER)).resolves.toBe("waiting");
    expect(await pending()).toEqual(["a"]);
  });
});
