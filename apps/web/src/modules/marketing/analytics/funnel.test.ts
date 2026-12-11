import { beforeEach, describe, expect, it, vi } from "vitest";

import { FunnelEvent, funnelData, trackFunnel } from "./funnel";

const { track } = vi.hoisted(() => ({
  track: vi.fn<(event: string, data?: Record<string, unknown>) => void>(),
}));
vi.mock("@workspace/analytics-web", () => ({ track }));

describe("funnel events", () => {
  beforeEach(() => track.mockClear());

  it("uses the agreed event names", () => {
    expect(FunnelEvent).toEqual({
      LANDING_VIEW: "landing_view",
      INSTALL_CLICK: "install_click",
    });
  });

  it("keeps store, utm and locale; drops anything else", () => {
    expect(
      funnelData({
        store: "chrome",
        locale: "en",
        search:
          "?utm_source=Reddit&utm_medium=social&utm_campaign=beta_1&email=a@b.c&utm_content=x",
      }),
    ).toEqual({
      store: "chrome",
      locale: "en",
      utm_source: "reddit",
      utm_medium: "social",
      utm_campaign: "beta_1",
    });
  });

  it("drops utm values that are not short slugs", () => {
    expect(
      funnelData({
        locale: "ar",
        search: `?utm_source=${encodeURIComponent("Sam Smith")}&utm_campaign=${"a".repeat(65)}`,
      }),
    ).toEqual({ locale: "ar" });
  });

  it("drops an unknown store or locale", () => {
    expect(funnelData({ store: "safari", locale: "Sam" })).toEqual({});
  });

  it("sends nothing without measurement consent", () => {
    expect(trackFunnel(FunnelEvent.LANDING_VIEW, { locale: "en" }, false)).toBe(
      false,
    );
    expect(track).not.toHaveBeenCalled();

    expect(
      trackFunnel(FunnelEvent.INSTALL_CLICK, { store: "edge" }, true),
    ).toBe(true);
    expect(track).toHaveBeenCalledWith("install_click", { store: "edge" });
  });
});
