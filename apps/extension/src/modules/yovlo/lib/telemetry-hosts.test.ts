import { OpenFeature, ProviderEvents } from "@openfeature/web-sdk";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

type BeforeSend = (event: { event: string }) => { event: string } | null;

const { flags, monitoring, flagsClient } = vi.hoisted(() => {
  /** posthog-js stand-ins: `init` is the first contact with PostHog. */
  const flags = {
    init: vi.fn<(key: string, config: Record<string, unknown>) => void>(),
    identify: vi.fn<(id: string, traits?: object) => void>(),
    reset: vi.fn<() => void>(),
  };
  const monitoring = {
    init: vi.fn<(key: string, config: Record<string, unknown>) => void>(),
    identify: vi.fn<() => void>(),
    reset: vi.fn<() => void>(),
    captureException: vi.fn<() => void>(),
  };
  /** posthog-js's shared client (flags): `__loaded` flips on `init`. */
  let loaded: (() => void) | undefined;
  const flagsClient = {
    __loaded: false,
    init: (key: string, config: Record<string, unknown>) => {
      flagsClient.__loaded = true;
      flags.init(key, config);
    },
    identify: flags.identify,
    reset: flags.reset,
    // Flags arrive as soon as they are asked for.
    reloadFeatureFlags: () => loaded?.(),
    onFeatureFlags: (callback: () => void) => {
      loaded = callback;
      return () => {
        loaded = undefined;
      };
    },
    setPersonPropertiesForFlags: () => undefined,
    group: () => undefined,
    getFeatureFlagResult: (key: string) =>
      key === "yovlo-automation" ? { key, enabled: false } : undefined,
  };
  return { flags, monitoring, flagsClient };
});

vi.mock("posthog-js", () => ({ posthog: flagsClient }));
vi.mock("posthog-js/dist/module.no-external", () => ({
  PostHog: function PostHog(this: Record<string, unknown>) {
    this.__loaded = false;
    this.init = (key: string, config: Record<string, unknown>) => {
      this.__loaded = true;
      monitoring.init(key, config);
    };
    this.captureException = monitoring.captureException;
    this.identify = monitoring.identify;
    this.reset = monitoring.reset;
  },
}));

/** Firefox's data-collection permission changes (the fake has no events). */
const permissionListeners: (() => void)[] = [];
const changePermissions = () => {
  for (const listener of permissionListeners) listener();
};

/** Lets fire-and-forget work and storage listeners finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const beforeSendOf = (init: typeof flags.init) =>
  init.mock.calls[0]?.[1].before_send as BeforeSend;

/** The flags provider started as the panel does; `automation` reads a flag. */
const evaluate = async () => {
  const { strategy } = await import("@workspace/flags-extension/posthog");
  await OpenFeature.setProviderAndWait(strategy.getProvider());
  return {
    syncContext: strategy.syncContext,
    automation: () =>
      OpenFeature.getClient().getBooleanValue("yovlo-automation", true),
  };
};

describe("no PostHog contact before usage-stats opt-in", () => {
  beforeEach(async () => {
    fakeBrowser.reset();
    vi.clearAllMocks();
    vi.resetModules();
    flagsClient.__loaded = false;
    // Chrome has no browser-managed data consent: the opt-in switch decides.
    fakeBrowser.permissions.getAll = async () => ({
      permissions: [],
      origins: [],
    });
    permissionListeners.length = 0;
    const addListener = (listener: () => void) => {
      permissionListeners.push(listener);
    };
    fakeBrowser.permissions.onAdded.addListener = addListener;
    fakeBrowser.permissions.onRemoved.addListener = addListener;
    await OpenFeature.clearProviders();
  });

  describe("feature flags", () => {
    it("never starts PostHog without consent: flags keep their defaults", async () => {
      const { syncContext, automation } = await evaluate();
      syncContext({ targetingKey: "user-1" });

      expect(flags.init).not.toHaveBeenCalled();
      expect(flags.identify).not.toHaveBeenCalled();
      expect(flags.reset).not.toHaveBeenCalled();
      expect(automation()).toBe(true);
    });

    it("starts PostHog when usage stats turn on, with the latest identity", async () => {
      const { syncContext, automation } = await evaluate();
      syncContext({ targetingKey: "user-1" });
      const changed = vi.fn<() => void>();
      OpenFeature.addHandler(ProviderEvents.ConfigurationChanged, changed);

      await fakeBrowser.storage.local.set({ telemetryConsent: true });
      await settle();
      await settle();

      expect(flags.init).toHaveBeenCalledTimes(1);
      expect(flags.identify).toHaveBeenCalledWith("user-1", {});
      expect(automation()).toBe(false);
      expect(changed).toHaveBeenCalled();
    });

    it("stops when usage stats turn off: defaults again, nothing sent", async () => {
      await fakeBrowser.storage.local.set({ telemetryConsent: true });
      const { syncContext, automation } = await evaluate();
      expect(automation()).toBe(false);

      await fakeBrowser.storage.local.set({ telemetryConsent: false });
      await settle();
      syncContext(null);

      expect(automation()).toBe(true);
      expect(flags.reset).not.toHaveBeenCalled();
      expect(beforeSendOf(flags.init)({ event: "$identify" })).toBeNull();
    });
  });

  describe("monitoring", () => {
    it("never starts PostHog without consent", async () => {
      const { initialize, captureException } =
        await import("@workspace/monitoring-extension");

      initialize();
      captureException(new Error("boom"));
      await settle();

      expect(monitoring.init).not.toHaveBeenCalled();
      expect(monitoring.captureException).not.toHaveBeenCalled();
    });

    it("starts with consent and drops events once it is withdrawn", async () => {
      await fakeBrowser.storage.local.set({ telemetryConsent: true });
      const { initialize } = await import("@workspace/monitoring-extension");

      initialize();
      await settle();
      await settle();
      expect(monitoring.init).toHaveBeenCalledTimes(1);
      const beforeSend = beforeSendOf(monitoring.init);
      expect(beforeSend({ event: "$exception" })).not.toBeNull();

      await fakeBrowser.storage.local.set({ telemetryConsent: false });
      await settle();
      await settle();
      expect(beforeSend({ event: "$exception" })).toBeNull();
    });

    it("stops when Firefox's data-collection permission is removed", async () => {
      let granted = ["technicalAndInteraction"];
      fakeBrowser.permissions.getAll = async () => {
        const firefox = {
          permissions: [],
          origins: [],
          data_collection: granted,
        };
        return firefox;
      };
      const { initialize } = await import("@workspace/monitoring-extension");

      initialize();
      await settle();
      await settle();
      const beforeSend = beforeSendOf(monitoring.init);
      expect(beforeSend({ event: "$exception" })).not.toBeNull();

      granted = [];
      changePermissions();
      await settle();
      expect(beforeSend({ event: "$exception" })).toBeNull();
    });
  });
});
