import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import {
  DISCLOSURE_VERSION,
  acceptDisclosure,
  mayReadPage,
  needsDisclosure,
} from "./disclosure";
import { storage } from "./storage";

// The disclosure is accepted in the panel: an extension page.
vi.mock("./secrets", () => import("./secrets.fake"));

describe("data disclosure", () => {
  beforeEach(() => fakeBrowser.reset());

  it("is needed on a fresh install", async () => {
    expect(needsDisclosure(await storage.getSettings())).toBe(true);
  });

  it("stores the accepted version and is not shown again", async () => {
    await acceptDisclosure();
    const settings = await storage.getSettings();
    expect(settings.disclosureAccepted).toBe(DISCLOSURE_VERSION);
    expect(needsDisclosure(settings)).toBe(false);
  });

  it("shows again when the data practice changes (new version)", async () => {
    await acceptDisclosure();
    const settings = await storage.getSettings();
    expect(needsDisclosure(settings, DISCLOSURE_VERSION + 1)).toBe(true);
  });

  it("an onboarded user who never accepted still sees it", () => {
    expect(needsDisclosure({ disclosureAccepted: 0 })).toBe(true);
  });

  it("keeps the page unread until the user accepts", async () => {
    await storage.setSettings({ onboarded: true });
    expect(await mayReadPage()).toBe(false);
    await acceptDisclosure();
    expect(await mayReadPage()).toBe(true);
  });
});
