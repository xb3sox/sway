// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";
import { storage as browserStorage } from "wxt/utils/storage";

import { yovloSyncSchema } from "@workspace/api/schema";

import { fakeLocks } from "./locks.fake";
import { toSnapshot } from "./storage";

import type { Activity, Conversation, Goal } from "./storage";

const GOAL: Goal = {
  text: "find someone",
  targetDates: 3,
  deadline: "2027-01-01",
  createdAt: 1,
};
const CHATS: Conversation[] = [
  {
    matchId: "m1",
    name: "Lina",
    messages: [{ role: "them", content: "hey" }],
    updatedAt: 1,
    date: { stage: "confirmed", at: 5, when: "2026-12-01", place: "Cafe" },
  },
];
const ACTIVITY: Activity[] = [
  { kind: "like", name: "Lina", at: 2, via: "auto" },
];

interface Options {
  headers?: Record<string, string>;
  init?: { signal?: AbortSignal };
}
const { state, put, remove } = vi.hoisted(() => ({
  state: {
    cloudSync: false,
    /** Who turned sync on; undefined: an older version didn't say. */
    cloudSyncFor: undefined as string | undefined,
    user: null as { id: string } | null,
    /** Who the server says is signed in, when the panel hasn't noticed yet. */
    cookie: undefined as { id: string } | undefined,
  },
  put: vi.fn<
    (body: { json: unknown }, options?: Options) => Promise<Response>
  >(),
  remove:
    vi.fn<
      (body: Record<string, never>, options?: Options) => Promise<Response>
    >(),
}));
// The cloud API, mocked: tests never call the real server.
vi.mock("~/lib/api", () => ({
  api: { yovlo: { sync: { $put: put, $delete: remove } } },
}));
vi.mock("~/lib/auth", () => ({
  authClient: {
    getSession: async () => {
      const user = state.cookie ?? state.user;
      return user && { user };
    },
  },
}));
vi.mock("./account", () => ({ useSignedIn: () => ({ user: state.user }) }));
vi.mock("./secrets", () => import("./secrets.fake"));
vi.mock("./outbox", async (original) => {
  const actual = await original<typeof import("./outbox")>();
  return { ...actual, outboxOp: actual.runOutboxOp };
});
vi.mock("./hooks", async (original) => ({
  ...(await original<typeof import("./hooks")>()),
  useSettings: () => ({
    cloudSync: state.cloudSync,
    cloudSyncFor: state.cloudSyncFor,
  }),
  useGoal: () => GOAL,
  useConversations: () => CHATS,
  useActivity: () => ACTIVITY,
}));

const PENDING = "local:cloudDeletePending";
const COPIES = "local:cloudCopies";
const pending = () => browserStorage.getItem<Record<string, number>>(PENDING);
const copies = () => browserStorage.getItem<Record<string, number>>(COPIES);

/** The panel's modules, as loaded since the last `restart`. */
let sync: typeof import("./sync");
let status: typeof import("./sync-status").syncStatus;

/** A closed panel or browser: module memory is gone, stored data stays. */
const restart = async () => {
  vi.resetModules();
  sync = await import("./sync");
  status = (await import("./sync-status")).syncStatus;
};

/** A server answer that lands when the test says so. */
const held = () => {
  const gate: { open?: () => void } = {};
  const promise = new Promise<void>((resolve) => (gate.open = resolve));
  return { promise, resolve: () => gate.open?.() };
};

const settle = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

/** Opens the panel's sync hook, without waiting. */
const open = async () => {
  const { useCloudSync } = sync;
  const Sync = () => {
    useCloudSync();
    return null;
  };
  const root = createRoot(document.createElement("div"));
  const render = () => act(async () => root.render(<Sync />));
  await render();
  await settle();
  return { render, unmount: () => act(() => root.unmount()) };
};

/** Mounts the panel's sync hook, then waits out its debounce. */
const mount = async () => {
  const panel = await open();
  await settle(10_000);
  return panel;
};

/** The Settings switch, as `userId`; the mocked settings follow. */
const toggle = async (on: boolean, userId = "user-1") => {
  const done = sync.setCloudSync(userId, on);
  await vi.advanceTimersByTimeAsync(1_000);
  await done;
  state.cloudSync = on;
  if (on) state.cloudSyncFor = userId;
};

/** Never answers; ends only when the caller gives up. */
const hang = (_body: unknown, options?: Options) =>
  new Promise<Response>((_, reject) =>
    options?.init?.signal?.addEventListener("abort", () =>
      reject(new Error("timed out")),
    ),
  );

describe("cloud sync", () => {
  beforeEach(async () => {
    fakeBrowser.reset();
    vi.stubGlobal("navigator", { onLine: true, locks: fakeLocks() });
    Object.assign(state, {
      cloudSync: false,
      cloudSyncFor: undefined,
      user: { id: "user-1" },
      cookie: undefined,
    });
    put.mockReset();
    put.mockResolvedValue(Response.json({ success: true }));
    remove.mockReset();
    remove.mockResolvedValue(Response.json({ success: true }));
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    // Real AbortSignal.timeout ignores fake timers.
    vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
      const gate = new AbortController();
      setTimeout(() => gate.abort(), ms);
      return gate.signal;
    });
    vi.useFakeTimers({
      toFake: [
        "Date",
        "setTimeout",
        "clearTimeout",
        "setInterval",
        "clearInterval",
      ],
    });
    await restart();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("uploads nothing while sync is off", async () => {
    const root = await mount();
    expect(put).not.toHaveBeenCalled();
    root.unmount();
  });

  it("uploads nothing when signed out, even with sync on", async () => {
    Object.assign(state, { cloudSync: true, user: null });
    const root = await mount();
    expect(put).not.toHaveBeenCalled();
    root.unmount();
  });

  it("opted in: uploads only the toSnapshot summary", async () => {
    await toggle(true);
    const root = await mount();

    expect(put).toHaveBeenCalledTimes(1);
    const [body, options] = put.mock.calls[0] ?? [];
    expect(body).toStrictEqual({ json: toSnapshot(GOAL, CHATS, ACTIVITY) });
    // Whose account it is meant for, so the server can refuse another.
    expect(options?.headers).toEqual({ "X-Yovlo-Account": "user-1" });
    // Names, chats and places stay on the device.
    expect(JSON.stringify(body)).not.toMatch(/Lina|hey|Cafe|find someone|m1/);
    root.unmount();
  });

  it("uploads to an API that doesn't know the account header", async () => {
    // Before the header: a strict body, every header ignored.
    put.mockImplementation(async (body) =>
      yovloSyncSchema.safeParse(body.json).success
        ? Response.json({ ok: true })
        : new Response(null, { status: 400 }),
    );
    await toggle(true);
    const root = await mount();
    expect(put).toHaveBeenCalledTimes(1);
    expect(status.get()).toBeNull();
    root.unmount();
  });

  it("remembers that a copy may exist before it is sent", async () => {
    put.mockImplementation(async () => {
      expect(await copies()).toHaveProperty("user-1");
      return Response.json({ success: true });
    });
    await toggle(true);
    const root = await mount();
    expect(put).toHaveBeenCalledTimes(1);
    root.unmount();
  });

  describe("turning sync off", () => {
    beforeEach(async () => {
      await browserStorage.setItem(COPIES, { "user-1": 1 });
      await toggle(true);
    });

    it("deletes the copy, for that account by name", async () => {
      await toggle(false);
      const root = await open();
      expect(remove).toHaveBeenCalledTimes(1);
      const [body, options] = remove.mock.calls[0] ?? [];
      expect(body).toEqual({});
      expect(options?.headers).toEqual({ "X-Yovlo-Account": "user-1" });
      expect(await pending()).toEqual({});
      expect(await copies()).toEqual({});
      expect(status.get()).toBeNull();
      root.unmount();
    });

    it("keeps only the account id and a time until the copy is gone", async () => {
      await toggle(false);
      expect(await pending()).toEqual({ "user-1": expect.any(Number) });
    });

    it("a failed deletion is retried after a restart", async () => {
      remove.mockRejectedValue(new Error("offline"));
      await toggle(false);
      const before = await open();
      expect(status.get()).toBe("user-1");
      expect(await pending()).toHaveProperty("user-1");
      expect(await copies()).toHaveProperty("user-1");
      before.unmount();

      await restart();
      remove.mockClear();
      remove.mockResolvedValue(Response.json({ success: true }));
      const after = await open();
      expect(remove).toHaveBeenCalledTimes(1);
      expect(await pending()).toEqual({});
      expect(await copies()).toEqual({});
      after.unmount();
    });

    it("another account signed in after the restart: its copy stays, the first one's goes later", async () => {
      remove.mockRejectedValue(new Error("offline"));
      await toggle(false);
      (await open()).unmount();

      await restart();
      remove.mockClear();
      remove.mockResolvedValue(Response.json({ success: true }));
      state.user = { id: "user-2" };
      const panel = await open();
      await settle(300_000);
      expect(remove).not.toHaveBeenCalled();
      expect(await pending()).toHaveProperty("user-1");

      state.user = { id: "user-1" };
      await panel.render();
      await settle();
      expect(remove).toHaveBeenCalledTimes(1);
      expect(await pending()).toEqual({});
      panel.unmount();
    });

    it("signed in elsewhere as someone else, not noticed yet: deletes nothing", async () => {
      state.cookie = { id: "user-2" };
      await toggle(false);
      const root = await open();
      expect(remove).not.toHaveBeenCalled();
      expect(await pending()).toHaveProperty("user-1");
      root.unmount();
    });

    it("signed out: waits", async () => {
      await toggle(false);
      state.user = null;
      const root = await open();
      await settle(300_000);
      expect(remove).not.toHaveBeenCalled();
      expect(await pending()).toHaveProperty("user-1");
      root.unmount();
    });

    it("retries while open, and at once when back online", async () => {
      remove.mockRejectedValue(new Error("offline"));
      await toggle(false);
      const root = await open();
      expect(remove).toHaveBeenCalledTimes(1);
      await settle(60_000);
      expect(remove).toHaveBeenCalledTimes(2);
      remove.mockResolvedValue(Response.json({ success: true }));
      window.dispatchEvent(new Event("online"));
      await settle();
      expect(remove).toHaveBeenCalledTimes(3);
      expect(status.get()).toBeNull();
      await settle(300_000);
      expect(remove).toHaveBeenCalledTimes(3);
      root.unmount();
    });

    it("sync on again after a failure: the fresh copy is never deleted", async () => {
      remove.mockRejectedValue(new Error("offline"));
      await toggle(false);
      (await open()).unmount();
      await toggle(true);
      expect(await pending()).toEqual({});

      await restart();
      remove.mockClear();
      const root = await mount();
      expect(put).toHaveBeenCalledTimes(1);
      expect(remove).not.toHaveBeenCalled();
      root.unmount();
    });

    it("another account turning sync on keeps the first one's deletion", async () => {
      await toggle(false);
      await toggle(true, "user-2");
      expect(await pending()).toEqual({ "user-1": expect.any(Number) });
    });

    it("two accounts can wait at the same time", async () => {
      await toggle(false);
      await toggle(false, "user-2");
      expect(Object.keys((await pending()) ?? {})).toEqual([
        "user-1",
        "user-2",
      ]);
    });

    it("another account's sync stays on, and never uploads for this one", async () => {
      await toggle(false);
      await toggle(true, "user-2");
      const root = await mount();
      await settle(1_000);
      expect(remove).toHaveBeenCalledTimes(1);
      expect(put).not.toHaveBeenCalled();
      expect(
        await browserStorage.getItem<{ cloudSync: boolean }>("local:settings"),
      ).toMatchObject({ cloudSync: true, cloudSyncFor: "user-2" });
      root.unmount();
    });

    it("a hanging upload gives up, then the deletion runs, twice to be sure", async () => {
      put.mockImplementation(hang);
      remove.mockImplementation(async () => Response.json({ success: true }));
      const root = await mount();
      expect(put).toHaveBeenCalledTimes(1);
      await toggle(false);
      await root.render();
      expect(remove).not.toHaveBeenCalled();
      await settle(20_000);
      expect(remove).toHaveBeenCalledTimes(1);
      // The upload may still land late: the request stays for one more round.
      expect(await pending()).toHaveProperty("user-1");
      await settle(60_000);
      expect(remove).toHaveBeenCalledTimes(2);
      expect(await pending()).toEqual({});
      root.unmount();
    });

    it("a hanging deletion gives up and offers Retry", async () => {
      remove.mockImplementation(hang);
      await toggle(false);
      const root = await open();
      expect(status.get()).toBeNull();
      await settle(20_000);
      expect(status.get()).toBe("user-1");
      remove.mockResolvedValue(Response.json({ success: true }));
      status.retry();
      await settle();
      expect(await pending()).toEqual({});
      root.unmount();
    });

    it("an upload in flight finishes before the deletion, and none follows", async () => {
      const calls: string[] = [];
      const { promise, resolve: land } = held();
      put.mockImplementation(async () => {
        calls.push("put");
        await promise;
        calls.push("put done");
        return Response.json({ success: true });
      });
      remove.mockImplementation(async () => {
        calls.push("delete");
        return Response.json({ success: true });
      });
      const root = await mount();
      status.retry(); // a second upload, queued behind the first
      await toggle(false);
      await root.render();
      expect(calls).toEqual(["put"]);
      land();
      await settle(10_000);
      expect(calls).toEqual(["put", "put done", "delete"]);
      expect(await copies()).toEqual({});
      root.unmount();
    });

    it("an old success doesn't clear a newer request", async () => {
      const { promise, resolve: land } = held();
      remove.mockImplementationOnce(async () => {
        await promise;
        return Response.json({ success: true });
      });
      await browserStorage.setItem(PENDING, { "user-1": 1 });
      const root = await open();
      expect(remove).toHaveBeenCalledTimes(1);
      await act(() => browserStorage.setItem(PENDING, { "user-1": 2 }));
      land();
      await settle(1_000);
      expect(remove).toHaveBeenCalledTimes(2);
      expect(await pending()).toEqual({});
      root.unmount();
    });
  });

  it("a deletion kept by an older version is still retried", async () => {
    await browserStorage.setItem(PENDING, "user-1");
    const root = await open();
    expect(remove).toHaveBeenCalledTimes(1);
    expect(await pending()).toEqual({});
    root.unmount();
  });

  describe("an install that synced before copies were remembered", () => {
    beforeEach(async () => {
      await browserStorage.setItem("local:settings", { cloudSync: true });
      state.cloudSync = true;
    });

    it("remembers the last account it knew, before another one is looked at", async () => {
      await browserStorage.setItem("local:cloudAiFor", "user-1");
      state.user = { id: "user-2" };
      const root = await open();
      expect(await copies()).toHaveProperty("user-1");
      root.unmount();
    });

    it("no account known: remembers that there may be one", async () => {
      state.user = null;
      const root = await open();
      expect(Object.keys((await copies()) ?? {})).toHaveLength(1);
      root.unmount();
    });
  });

  it("turning sync on remembers the account at once", async () => {
    await toggle(true);
    expect(await copies()).toHaveProperty("user-1");
  });
});
