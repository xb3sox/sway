import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

const { init, reset, capture, identify } = vi.hoisted(() => ({
  init: vi.fn<(config?: Record<string, unknown>) => void>(),
  reset: vi.fn<(resetDeviceId?: boolean) => void>(),
  capture: vi.fn<() => void>(),
  identify: vi.fn<() => void>(),
}));
vi.mock("posthog-js/dist/module.no-external", () => ({
  PostHog: function PostHog(this: Record<string, unknown>) {
    this.__loaded = false;
    this.init = (_key: string, config: Record<string, unknown>) => {
      this.__loaded = true;
      init(config);
    };
    this.reset = reset;
    this.get_distinct_id = () => "sdk-fresh-id";
    this.capture = capture;
    this.identify = identify;
  },
}));

/** A fresh provider (not started) for each test. */
const load = async () => {
  vi.resetModules();
  return import("@workspace/analytics-extension");
};

/** Lets the fire-and-forget strategy calls finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const stored = new Map<string, string>();

/** What another panel's sign-out writes: a new id and a fresh token, at once. */
const otherPanelSignsOut = () =>
  fakeBrowser.storage.local.set({
    posthog_distinct_id: `rotated-${Math.random()}`,
    posthog_signout: `token-${Math.random()}`,
  });

describe("analytics before opt-in", () => {
  beforeEach(() => {
    fakeBrowser.reset();
    // Implementations too: one test's simulated panel must not leak.
    vi.resetAllMocks();
    stored.clear();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
      removeItem: (key: string) => stored.delete(key),
    });
    // Chrome has no browser-managed data consent: the opt-in switch decides.
    fakeBrowser.permissions.getAll = async () => ({
      permissions: [],
      origins: [],
    });
  });

  it("a signed-out panel with no linked account keeps the install id", async () => {
    const { env } = await import("@workspace/analytics-extension/env");
    const identity = `ph_${env.VITE_POSTHOG_KEY}_posthog`;
    stored.set(identity, '{"distinct_id":"install","$user_state":"anonymous"}');
    await fakeBrowser.storage.local.set({ posthog_distinct_id: "install" });
    const { reset: resetAnalytics } = await load();

    resetAnalytics();
    await settle();

    expect(stored.has(identity)).toBe(true);
    const { posthog_distinct_id: installId } =
      await fakeBrowser.storage.local.get("posthog_distinct_id");
    expect(installId).toBe("install");
  });

  it("an identity stored by an earlier SDK start counts as linked", async () => {
    const { env } = await import("@workspace/analytics-extension/env");
    const identity = `ph_${env.VITE_POSTHOG_KEY}_posthog`;
    stored.set(identity, '{"distinct_id":"acct","$user_state":"identified"}');
    await fakeBrowser.storage.local.set({ posthog_distinct_id: "old-install" });
    const { reset: resetAnalytics } = await load();

    resetAnalytics();
    await settle();

    expect(stored.has(identity)).toBe(false);
    const { posthog_distinct_id: installId } =
      await fakeBrowser.storage.local.get("posthog_distinct_id");
    expect(installId).not.toBe("old-install"); // rotated, not reused
  });

  it("a signed-out reset forgets the stored identity without starting PostHog", async () => {
    const { env } = await import("@workspace/analytics-extension/env");
    const identity = `ph_${env.VITE_POSTHOG_KEY}_posthog`;
    stored.set(identity, '{"distinct_id":"old-account"}');
    stored.set("unrelated", "kept");
    await fakeBrowser.storage.local.set({
      posthog_distinct_id: "old-install",
      posthog_identified: true,
    });
    const { reset: resetAnalytics } = await load();

    resetAnalytics();
    await settle();

    expect(init).not.toHaveBeenCalled();
    expect(reset).not.toHaveBeenCalled();
    expect(stored.has(identity)).toBe(false);
    expect(stored.get("unrelated")).toBe("kept");
    const { posthog_distinct_id: installId } =
      await fakeBrowser.storage.local.get("posthog_distinct_id");
    expect(installId).not.toBe("old-install"); // rotated, not reused
    const { posthog_identified: flag } =
      await fakeBrowser.storage.local.get("posthog_identified");
    expect(flag).toBeUndefined();
  });

  it("an identify marks the account as linked", async () => {
    await fakeBrowser.storage.local.set({ telemetryConsent: true });
    const { identify: identifyUser } = await load();

    identifyUser("account-1", {});
    for (let i = 0; i < 5; i += 1) await settle();

    expect(identify).toHaveBeenCalledTimes(1);
    const { posthog_identified: flag } =
      await fakeBrowser.storage.local.get("posthog_identified");
    expect(flag).toBe(true);
  });

  it("after a sign-out, the next capture waits for the reset", async () => {
    await fakeBrowser.storage.local.set({ telemetryConsent: true });
    const order: string[] = [];
    reset.mockImplementation(() => order.push("reset"));
    capture.mockImplementation(() => order.push("capture"));
    const {
      identify: identifyUser,
      reset: resetAnalytics,
      track,
    } = await load();
    identifyUser("account-1", {});
    for (let i = 0; i < 5; i += 1) await settle();

    resetAnalytics(); // signed out with PostHog already started
    track("yovlo_onboarded", {});
    for (let i = 0; i < 5; i += 1) await settle();

    expect(order).toEqual(["reset", "capture"]);
  });

  it("a panel that identified resets even after another panel cleared the flag", async () => {
    await fakeBrowser.storage.local.set({ telemetryConsent: true });
    const { identify: identifyUser, reset: resetAnalytics } = await load();
    identifyUser("account-1", {});
    for (let i = 0; i < 5; i += 1) await settle();
    // Another panel signed out first: shared flag gone, identity anonymous.
    await fakeBrowser.storage.local.remove("posthog_identified");

    resetAnalytics();
    for (let i = 0; i < 5; i += 1) await settle();

    expect(reset).toHaveBeenCalledTimes(1);
  });

  it("a sign-out with PostHog started rotates the shared install id", async () => {
    await fakeBrowser.storage.local.set({ telemetryConsent: true });
    const { identify: identifyUser, reset: resetAnalytics } = await load();
    identifyUser("account-1", {});
    for (let i = 0; i < 5; i += 1) await settle();
    const { posthog_distinct_id: linked } = await fakeBrowser.storage.local.get(
      "posthog_distinct_id",
    );
    expect(linked).toBeTruthy();

    resetAnalytics();
    for (let i = 0; i < 5; i += 1) await settle();

    expect(reset).toHaveBeenCalledTimes(1);
    const { posthog_distinct_id: after } = await fakeBrowser.storage.local.get(
      "posthog_distinct_id",
    );
    expect(after).not.toBe(linked); // rotated, not reused
  });

  it("a start before the session resolves keeps an older SDK's account link", async () => {
    const { env } = await import("@workspace/analytics-extension/env");
    const identity = `ph_${env.VITE_POSTHOG_KEY}_posthog`;
    stored.set(identity, '{"distinct_id":"acct","$user_state":"identified"}');
    await fakeBrowser.storage.local.set({
      telemetryConsent: true,
      posthog_distinct_id: "old-install",
    });
    const { track, reset: resetAnalytics } = await load();

    track("yovlo_onboarded", {}); // starts PostHog first
    for (let i = 0; i < 5; i += 1) await settle();
    stored.set(identity, '{"distinct_id":"x","$user_state":"anonymous"}');
    resetAnalytics(); // then the session resolves signed out
    for (let i = 0; i < 5; i += 1) await settle();

    expect(reset).toHaveBeenCalledTimes(1);
    const { posthog_distinct_id: after } = await fakeBrowser.storage.local.get(
      "posthog_distinct_id",
    );
    expect(after).not.toBe("old-install"); // rotated, not reused
  });

  it("a panel resets when another panel's sign-out rotated its start id", async () => {
    await fakeBrowser.storage.local.set({ telemetryConsent: true });
    const { track, reset: resetAnalytics } = await load();
    track("yovlo_onboarded", {}); // started from the shared install id
    for (let i = 0; i < 5; i += 1) await settle();
    // Another panel identified, then signed out: shared id and flag gone.
    await otherPanelSignsOut();

    resetAnalytics();
    for (let i = 0; i < 5; i += 1) await settle();

    expect(reset).toHaveBeenCalledTimes(1);
  });

  it("an anonymous panel keeps its id on a signed-out reset", async () => {
    await fakeBrowser.storage.local.set({ telemetryConsent: true });
    const { track, reset: resetAnalytics } = await load();
    track("yovlo_onboarded", {});
    for (let i = 0; i < 5; i += 1) await settle();

    resetAnalytics();
    for (let i = 0; i < 5; i += 1) await settle();

    expect(reset).not.toHaveBeenCalled();
  });

  it("another panel's sign-out resets this panel at once, no reset call here", async () => {
    await fakeBrowser.storage.local.set({ telemetryConsent: true });
    const { track } = await load();
    track("yovlo_onboarded", {});
    for (let i = 0; i < 5; i += 1) await settle();
    expect(reset).not.toHaveBeenCalled();

    // The other panel rotates the shared install id.
    await otherPanelSignsOut();
    for (let i = 0; i < 5; i += 1) await settle();

    expect(reset).toHaveBeenCalledTimes(1);
  });

  it("an id rotated during start resets before the first capture", async () => {
    await fakeBrowser.storage.local.set({
      telemetryConsent: true,
      posthog_distinct_id: "linked",
    });
    const order: string[] = [];
    init.mockImplementation(() => {
      order.push("init");
      // The other panel signs out right as this one starts.
      void otherPanelSignsOut();
    });
    reset.mockImplementation(() => order.push("reset"));
    capture.mockImplementation(() => order.push("capture"));
    const { track } = await load();

    track("yovlo_onboarded", {});
    for (let i = 0; i < 8; i += 1) await settle();

    expect(order.slice(0, 3)).toEqual(["init", "reset", "capture"]);
  });

  it("a sign-out in another panel during identify keeps the account out", async () => {
    await fakeBrowser.storage.local.set({
      telemetryConsent: true,
      posthog_distinct_id: "linked",
    });
    init.mockImplementation(() => {
      void otherPanelSignsOut();
    });
    const { identify: identifyUser } = await load();

    identifyUser("account-1", {});
    for (let i = 0; i < 8; i += 1) await settle();

    expect(identify).not.toHaveBeenCalled();
  });

  it("two calls during the first start both wait for it", async () => {
    await fakeBrowser.storage.local.set({
      telemetryConsent: true,
      posthog_distinct_id: "linked",
    });
    const order: string[] = [];
    init.mockImplementation(() => {
      order.push("init");
      void otherPanelSignsOut();
    });
    reset.mockImplementation(() => order.push("reset"));
    capture.mockImplementation(() => order.push("capture"));
    const { track } = await load();

    track("yovlo_onboarded", {});
    track("yovlo_onboarded", {});
    for (let i = 0; i < 8; i += 1) await settle();

    expect(order).toEqual(["init", "reset", "capture", "capture"]);
  });

  it("a re-identified panel still hears a later sign-out elsewhere", async () => {
    await fakeBrowser.storage.local.set({ telemetryConsent: true });
    const { identify: identifyUser, reset: resetAnalytics } = await load();
    identifyUser("account-1", {});
    for (let i = 0; i < 5; i += 1) await settle();
    resetAnalytics(); // signed out here
    for (let i = 0; i < 5; i += 1) await settle();
    identifyUser("account-2", {}); // signed in again
    for (let i = 0; i < 5; i += 1) await settle();
    reset.mockClear();

    await otherPanelSignsOut();
    for (let i = 0; i < 5; i += 1) await settle();

    expect(reset).toHaveBeenCalledTimes(1);
  });

  it("another panel creating the install id at once is not a sign-out", async () => {
    await fakeBrowser.storage.local.set({ telemetryConsent: true });
    init.mockImplementation(() => {
      void fakeBrowser.storage.local.set({ posthog_distinct_id: "other-uuid" });
    });
    const { identify: identifyUser } = await load();

    identifyUser("account-1", {});
    for (let i = 0; i < 8; i += 1) await settle();

    expect(reset).not.toHaveBeenCalled();
    expect(identify).toHaveBeenCalledTimes(1);
  });

  it("a sign-out elsewhere during the first consent read drops the identify", async () => {
    await fakeBrowser.storage.local.set({ telemetryConsent: true });
    const { identify: identifyUser } = await load();

    identifyUser("account-1", {});
    await otherPanelSignsOut(); // before this panel ever started PostHog
    for (let i = 0; i < 8; i += 1) await settle();

    expect(identify).not.toHaveBeenCalled();
  });

  it("starts without feature flags, so a reset never calls PostHog", async () => {
    await fakeBrowser.storage.local.set({ telemetryConsent: true });
    const { track } = await load();

    track("yovlo_onboarded", {});
    for (let i = 0; i < 5; i += 1) await settle();

    expect(init).toHaveBeenCalledWith(
      expect.objectContaining({ advanced_disable_flags: true }),
    );
  });

  it("a sign-out resets the device id too", async () => {
    await fakeBrowser.storage.local.set({ telemetryConsent: true });
    const { identify: identifyUser, reset: resetAnalytics } = await load();
    identifyUser("account-1", {});
    for (let i = 0; i < 5; i += 1) await settle();

    resetAnalytics();
    for (let i = 0; i < 5; i += 1) await settle();

    expect(reset).toHaveBeenCalledWith(true);
  });

  it("an opt-out while a capture waits drops it", async () => {
    await fakeBrowser.storage.local.set({ telemetryConsent: true });
    init.mockImplementation(() => {
      // The user turns usage stats off while PostHog starts.
      void fakeBrowser.storage.local.set({ telemetryConsent: false });
    });
    const { track } = await load();

    track("yovlo_onboarded", {});
    for (let i = 0; i < 8; i += 1) await settle();

    expect(init).toHaveBeenCalledTimes(1);
    expect(capture).not.toHaveBeenCalled();
  });

  it("after a sign-out, new panels start from this panel's fresh id", async () => {
    await fakeBrowser.storage.local.set({ telemetryConsent: true });
    const { identify: identifyUser, reset: resetAnalytics } = await load();
    identifyUser("account-1", {});
    for (let i = 0; i < 5; i += 1) await settle();

    resetAnalytics();
    for (let i = 0; i < 5; i += 1) await settle();

    const { posthog_distinct_id: shared } = await fakeBrowser.storage.local.get(
      "posthog_distinct_id",
    );
    expect(shared).toBe("sdk-fresh-id");
  });

  it("an opt-out during identify links nothing", async () => {
    await fakeBrowser.storage.local.set({ telemetryConsent: true });
    init.mockImplementation(() => {
      void fakeBrowser.storage.local.set({ telemetryConsent: false });
    });
    const { identify: identifyUser } = await load();

    identifyUser("account-1", {});
    for (let i = 0; i < 8; i += 1) await settle();

    expect(identify).not.toHaveBeenCalled();
    const { posthog_identified: flag } =
      await fakeBrowser.storage.local.get("posthog_identified");
    expect(flag).toBeUndefined();
  });

  it("an opt-out while start waits never starts PostHog", async () => {
    const { env } = await import("@workspace/analytics-extension/env");
    stored.set(
      `ph_${env.VITE_POSTHOG_KEY}_posthog`,
      '{"distinct_id":"acct","$user_state":"identified"}',
    );
    await fakeBrowser.storage.local.set({ telemetryConsent: true });
    const { track, reset: resetAnalytics } = await load();

    resetAnalytics(); // a sign-out reset start has to wait for
    track("yovlo_onboarded", {});
    await fakeBrowser.storage.local.set({ telemetryConsent: false });
    for (let i = 0; i < 8; i += 1) await settle();

    expect(init).not.toHaveBeenCalled();
    expect(capture).not.toHaveBeenCalled();
  });

  it("tracking without consent never starts PostHog", async () => {
    const { track } = await load();

    track("yovlo_onboarded", {});
    await settle();

    expect(init).not.toHaveBeenCalled();
    expect(capture).not.toHaveBeenCalled();
  });

  it("starts and captures once the user opted in", async () => {
    await fakeBrowser.storage.local.set({ telemetryConsent: true });
    const { track } = await load();

    track("yovlo_onboarded", {});
    await settle();
    await settle();

    expect(init).toHaveBeenCalledTimes(1);
    expect(capture).toHaveBeenCalledTimes(1);
  });

  it("a sign-out while identify is starting keeps the account id out", async () => {
    await fakeBrowser.storage.local.set({ telemetryConsent: true });
    const { identify: identifyUser, reset: resetAnalytics } = await load();

    identifyUser("account-1", {});
    resetAnalytics(); // signed out before PostHog finished starting
    await settle();
    await settle();

    expect(identify).not.toHaveBeenCalled();
  });
});
