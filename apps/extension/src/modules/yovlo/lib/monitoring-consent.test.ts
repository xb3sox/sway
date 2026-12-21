import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

const { init, identify } = vi.hoisted(() => ({
  init: vi.fn<(config?: Record<string, unknown>) => void>(),
  identify: vi.fn<(id: string) => void>(),
}));
vi.mock("posthog-js/dist/module.no-external", () => ({
  PostHog: function PostHog(this: Record<string, unknown>) {
    this.__loaded = false;
    this.init = (_key: string, config: Record<string, unknown>) => {
      this.__loaded = true;
      init(config);
    };
    this.captureException = vi.fn<() => void>();
    this.identify = identify;
    this.reset = vi.fn<() => void>();
  },
}));

/** A fresh provider (not started) for each test. */
const load = async () => {
  vi.resetModules();
  return import("@workspace/monitoring-extension");
};

/** Lets the fire-and-forget strategy calls finish. */
const settle = async () => {
  for (let i = 0; i < 8; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};

/** The config PostHog was started with. */
const beforeSend = () => {
  const config = init.mock.calls[0]?.[0] as
    | { before_send: (event: object) => object | null }
    | undefined;
  return config?.before_send;
};

describe("crash reports and the usage-stats switch", () => {
  beforeEach(() => {
    fakeBrowser.reset();
    vi.resetAllMocks();
    // Chrome has no browser-managed data consent: the opt-in switch decides.
    fakeBrowser.permissions.getAll = async () => ({
      permissions: [],
      origins: [],
    });
    // Firefox-only consent events: never fire on Chrome.
    vi.spyOn(fakeBrowser.permissions.onAdded, "addListener").mockReturnValue();
    vi.spyOn(
      fakeBrowser.permissions.onRemoved,
      "addListener",
    ).mockReturnValue();
  });

  it("a panel started with usage stats off sends nothing", async () => {
    const { initialize } = await load();

    initialize();
    await settle();

    expect(init).not.toHaveBeenCalled();
  });

  it("turning usage stats on in an open panel starts monitoring", async () => {
    const { initialize } = await load();
    initialize();
    await settle();
    expect(init).not.toHaveBeenCalled();

    await fakeBrowser.storage.local.set({ telemetryConsent: true });
    await settle();

    expect(init).toHaveBeenCalledTimes(1);
    expect(beforeSend()?.({ event: "$exception" })).not.toBeNull();
  });

  it("turning usage stats off again stops sending", async () => {
    const { initialize } = await load();
    initialize();
    await settle();
    await fakeBrowser.storage.local.set({ telemetryConsent: true });
    await settle();

    await fakeBrowser.storage.local.set({ telemetryConsent: false });
    await settle();

    expect(beforeSend()?.({ event: "$exception" })).toBeNull();
  });

  it("opting in with a signed-in user attributes reports to them", async () => {
    const { initialize, identify: identifyUser } = await load();
    initialize();
    identifyUser({ id: "user-1" });
    await settle();
    expect(identify).not.toHaveBeenCalled();

    await fakeBrowser.storage.local.set({ telemetryConsent: true });
    await settle();

    expect(identify).toHaveBeenCalledWith("user-1");
  });
});
