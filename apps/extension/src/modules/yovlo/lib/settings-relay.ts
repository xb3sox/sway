import { browser } from "wxt/browser";
import { z } from "zod";

import { contentPatch, storage } from "./storage";

import type { Settings } from "./storage";

/** Who sent a runtime message, as the background sees it. */
export interface Sender {
  id?: string;
  tab?: { id?: number };
}

const settingsPatch = z.custom<Partial<Settings>>(
  (v) => typeof v === "object" && v !== null && !Array.isArray(v),
);

/**
 * The one way a Tinder tab changes settings: this extension's content script
 * only (it runs in a tab), and never actions, AI picks or where keys go.
 */
export const applyContentSettings = async (data: unknown, sender: Sender) => {
  if (sender.id !== browser.runtime.id || !sender.tab) return false;
  const parsed = settingsPatch.safeParse(data);
  if (!parsed.success) return false;
  const patch = contentPatch(parsed.data);
  if (!Object.keys(patch).length) return false;
  await storage.setSettings(patch);
  return true;
};
