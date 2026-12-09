import { afterEach, describe, expect, it, vi } from "vitest";

import { forSite } from "../storage";
import {
  hasSiteAccess,
  removeSiteAccess,
  requestSiteAccess,
  syncSiteScripts,
} from "./access";
import { SITES, optionalSiteHosts, requiredSiteHosts } from "./sites";

import type { Conversation } from "../storage";
import type { Site } from "./sites";

/** A made-up site turned on later (only Tinder ships today). */
const later = {
  ...SITES.tinder,
  name: "Later",
  tabUrls: ["https://later.example/*"],
  optional: true,
} as Site;

const stubChrome = (granted: boolean) => {
  const permissions = {
    contains: vi.fn<() => Promise<boolean>>(async () => granted),
    request: vi.fn<() => Promise<boolean>>(async () => granted),
    remove: vi.fn<() => Promise<boolean>>(async () => true),
  };
  const scripting = {
    getRegisteredContentScripts: vi.fn<() => Promise<unknown[]>>(
      async () => [],
    ),
    registerContentScripts: vi.fn<() => Promise<void>>(async () => undefined),
    unregisterContentScripts: vi.fn<() => Promise<void>>(async () => undefined),
  };
  vi.stubGlobal("chrome", { permissions, scripting });
  return { permissions, scripting };
};

afterEach(() => vi.unstubAllGlobals());

describe("site permissions", () => {
  it("grants Tinder at install and asks for no site hosts later", () => {
    expect(requiredSiteHosts()).toEqual([
      "https://tinder.com/*",
      "https://*.tinder.com/*",
    ]);
    expect(optionalSiteHosts()).toEqual([]);
  });

  it("never asks the browser for an install-time site", async () => {
    const { permissions } = stubChrome(false);
    expect(await hasSiteAccess(SITES.tinder)).toBe(true);
    expect(await requestSiteAccess(SITES.tinder)).toBe(true);
    expect(await removeSiteAccess(SITES.tinder)).toBe(false);
    expect(permissions.request).not.toHaveBeenCalled();
    expect(permissions.remove).not.toHaveBeenCalled();
  });

  it("asks for exactly an optional site's hosts on enable", async () => {
    const { permissions, scripting } = stubChrome(true);
    expect(await requestSiteAccess(later)).toBe(true);
    expect(permissions.request).toHaveBeenCalledWith({
      origins: ["https://later.example/*"],
      permissions: ["scripting"],
    });
    expect(scripting.registerContentScripts).toHaveBeenCalledWith([
      expect.objectContaining({ matches: ["https://later.example/*"] }),
    ]);
  });

  it("reports a granted site even if the background registered it first", async () => {
    const { scripting } = stubChrome(true);
    scripting.registerContentScripts.mockRejectedValueOnce(
      new Error("Duplicate script ID"),
    );
    expect(await requestSiteAccess(later)).toBe(true);
  });

  it("stays off when the user declines", async () => {
    const { scripting } = stubChrome(false);
    expect(await requestSiteAccess(later)).toBe(false);
    expect(await hasSiteAccess(later)).toBe(false);
    expect(scripting.registerContentScripts).not.toHaveBeenCalled();
  });

  it("gives an optional site's hosts back on disable", async () => {
    const { permissions } = stubChrome(true);
    expect(await removeSiteAccess(later)).toBe(true);
    expect(permissions.remove).toHaveBeenCalledWith({
      origins: ["https://later.example/*"],
    });
  });

  it("registers nothing while every site is install-time", async () => {
    const { scripting } = stubChrome(true);
    await syncSiteScripts();
    expect(scripting.registerContentScripts).not.toHaveBeenCalled();
  });
});

/** A chat on Tinder, or from before platforms (no site). */
const chat = (matchId: string, platform?: "tinder") =>
  ({
    matchId,
    name: "A",
    messages: [],
    updatedAt: 1,
    platform,
  }) as Conversation;

describe("site view", () => {
  it("shows every site's chats for all, one site's otherwise", () => {
    const list = [chat("m1", "tinder"), chat("m2")];
    expect(forSite(list, "all")).toBe(list);
    // A site this build doesn't know shows everything, not nothing.
    expect(forSite(list, "gone" as "tinder")).toBe(list);
    // Chats saved before platforms are Tinder's.
    expect(forSite(list, "tinder").map((c) => c.matchId)).toEqual(["m1", "m2"]);
  });
});
