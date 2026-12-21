// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { toSnapshot } from "./storage";
import { useCloudSync } from "./sync";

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

const { state, put, remove } = vi.hoisted(() => ({
  state: { cloudSync: false, user: null as { id: string } | null },
  put: vi.fn<(body: { json: unknown }) => Promise<Response>>(),
  remove: vi.fn<() => Promise<Response>>(),
}));
// The cloud API, mocked: tests never call the real server.
vi.mock("~/lib/api", () => ({
  api: { yovlo: { sync: { $put: put, $delete: remove } } },
}));
vi.mock("./account", () => ({ useAccount: () => ({ user: state.user }) }));
vi.mock("./hooks", () => ({
  useSettings: () => ({ cloudSync: state.cloudSync }),
  useGoal: () => GOAL,
  useConversations: () => CHATS,
  useActivity: () => ACTIVITY,
}));

const Sync = () => {
  useCloudSync();
  return null;
};

/** Mounts the panel's sync hook, then waits out its debounce. */
const mount = async () => {
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(<Sync />));
  await act(() => vi.advanceTimersByTimeAsync(10_000));
  return root;
};

describe("cloud sync", () => {
  beforeEach(() => {
    fakeBrowser.reset();
    Object.assign(state, { cloudSync: false, user: { id: "user-1" } });
    put.mockReset();
    put.mockResolvedValue(Response.json({ success: true }));
    remove.mockReset();
    remove.mockResolvedValue(Response.json({ success: true }));
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("uploads nothing while sync is off", async () => {
    const root = await mount();
    expect(put).not.toHaveBeenCalled();
    act(() => root.unmount());
  });

  it("uploads nothing when signed out, even with sync on", async () => {
    Object.assign(state, { cloudSync: true, user: null });
    const root = await mount();
    expect(put).not.toHaveBeenCalled();
    act(() => root.unmount());
  });

  it("opted in: uploads only the toSnapshot summary", async () => {
    state.cloudSync = true;
    const root = await mount();

    expect(put).toHaveBeenCalledTimes(1);
    const [body] = put.mock.calls[0] ?? [];
    expect(body).toEqual({ json: toSnapshot(GOAL, CHATS, ACTIVITY) });
    // Names, chats and places stay on the device.
    expect(JSON.stringify(body)).not.toMatch(/Lina|hey|Cafe|find someone|m1/);
    act(() => root.unmount());
  });
});
