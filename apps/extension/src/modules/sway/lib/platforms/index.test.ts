import { describe, expect, it } from "vitest";

import {
  DEFAULT_PLATFORM,
  PLATFORMS,
  activePlatform,
  platformFor,
  platformTabUrls,
} from ".";

describe("platform registry", () => {
  it("registers tinder under its own id", () => {
    expect(PLATFORMS.tinder.id).toBe("tinder");
    expect(DEFAULT_PLATFORM).toBe("tinder");
  });

  it("finds the platform by URL", () => {
    expect(platformFor("https://tinder.com/app/recs")?.id).toBe("tinder");
    expect(platformFor("https://www.tinder.com/app/messages/x")?.id).toBe(
      "tinder",
    );
    expect(platformFor("https://example.com/")).toBeUndefined();
    expect(platformFor("https://tinder.com.evil.io/")).toBeUndefined();
    expect(platformFor(undefined)).toBeUndefined();
  });

  it("falls back to the default platform", () => {
    expect(activePlatform("https://example.com/").id).toBe(DEFAULT_PLATFORM);
  });

  it("lists every platform's tab URLs", () => {
    expect(platformTabUrls()).toEqual([
      "https://tinder.com/*",
      "https://*.tinder.com/*",
    ]);
  });

  it("builds tinder paths", () => {
    expect(PLATFORMS.tinder.paths.thread("abc")).toBe("/app/messages/abc");
    expect(
      PLATFORMS.tinder.matchId(
        "https://tinder.com/app/messages/" + "a".repeat(24),
      ),
    ).toBe("a".repeat(24));
  });
});
