import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

const { init, reset, capture } = vi.hoisted(() => ({
  init: vi.fn<() => void>(),
  reset: vi.fn<() => void>(),
  capture: vi.fn<() => void>(),
}));
vi.mock("posthog-js/dist/module.no-external", () => ({
  PostHog: function PostHog(this: Record<string, unknown>) {
    this.__loaded = false;
    this.init = () => {
      this.__loaded = true;
      init();
    };
    this.reset = reset;
    this.capture = capture;
    this.identify = vi.fn<() => void>();
  },
}));

const { reset: resetAnalytics, track } =
  await import("@workspace/analytics-extension");

/** Lets the fire-and-forget strategy calls finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("analytics before opt-in", () => {
  beforeEach(() => {
    fakeBrowser.reset();
    vi.clearAllMocks();
    // Chrome has no browser-managed data consent: the opt-in switch decides.
    fakeBrowser.permissions.getAll = async () => ({
      permissions: [],
      origins: [],
    });
  });

  it("a signed-out reset never starts PostHog", async () => {
    resetAnalytics();
    await settle();

    expect(init).not.toHaveBeenCalled();
    expect(reset).not.toHaveBeenCalled();
  });

  it("tracking without consent never starts PostHog", async () => {
    track("sway_onboarded", {});
    await settle();

    expect(init).not.toHaveBeenCalled();
    expect(capture).not.toHaveBeenCalled();
  });

  it("starts once the user opted in, and applies the earlier reset first", async () => {
    await fakeBrowser.storage.local.set({ telemetryConsent: true });

    track("sway_onboarded", {});
    await settle();
    await settle();

    expect(init).toHaveBeenCalledTimes(1);
    // The signed-out reset asked for before start runs now, so an old
    // account's stored identity can't come back.
    expect(reset).toHaveBeenCalledTimes(1);
    expect(capture).toHaveBeenCalledTimes(1);
  });
});
