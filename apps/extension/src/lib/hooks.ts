import { useEffect, useMemo, useState } from "react";

import { isRtl, translatorFor } from "./i18n";
import {
  DEFAULT_AUTO_SWIPE,
  DEFAULT_AUTOMATION,
  DEFAULT_SETTINGS,
  KEYS,
} from "./storage";

import type {
  AutomationState,
  AutoSwipeState,
  Conversation,
  Goal,
  Profile,
  Activity,
  Outbox,
  Settings,
} from "./storage";

/** Subscribes to a chrome.storage value; objects are merged over their defaults. */
function useWatch<T>(key: string, fallback: T): T {
  const [value, setValue] = useState<T>(fallback);

  useEffect(() => {
    const apply = (raw: unknown) =>
      setValue(
        raw === undefined || raw === null
          ? fallback
          : fallback && typeof fallback === "object" && !Array.isArray(fallback)
            ? { ...fallback, ...(raw as object) }
            : (raw as T),
      );

    // A change event that lands first is newer than the initial read.
    let changed = false;
    void (async () => {
      const result = await chrome.storage.local.get(key);
      if (!changed) apply(result[key]);
    })();

    const listener = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string,
    ) => {
      if (area === "local" && changes[key]) {
        changed = true;
        apply(changes[key]?.newValue);
      }
    };

    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fallback is a module constant
  }, [key]);

  return value;
}

const NO_CONVERSATIONS: Conversation[] = [];

export const useSettings = () =>
  useWatch<Settings>(KEYS.settings, DEFAULT_SETTINGS);
export const useGoal = () => useWatch<Goal | null>(KEYS.goal, null);
export const useConversations = () =>
  useWatch<Conversation[]>(KEYS.conversations, NO_CONVERSATIONS);
export const useAutoSwipe = () =>
  useWatch<AutoSwipeState>(KEYS.autoSwipe, DEFAULT_AUTO_SWIPE);
export const useAutomation = () =>
  useWatch<AutomationState>(KEYS.automation, DEFAULT_AUTOMATION);

const NO_ACTIVITY: Activity[] = [];
export const useActivity = () =>
  useWatch<Activity[]>(KEYS.activity, NO_ACTIVITY);
export const useOutbox = () => useWatch<Outbox | null>(KEYS.outbox, null);
export const useProfile = () => useWatch<Profile | null>(KEYS.profile, null);
/** null = no AI call made yet; false = last call found no provider. */
export const useAiOk = () => useWatch<boolean | null>(KEYS.aiOk, null);

export const useT = () => {
  const { locale } = useSettings();
  const t = useMemo(() => translatorFor(locale), [locale]);
  return { t, locale, rtl: isRtl(locale) };
};

const isTinder = (url?: string) =>
  /^https:\/\/([\w-]+\.)?tinder\.com\//.test(url ?? "");

/**
 * Is a tinder tab open in this browser? Automation runs there; without
 * one SWAY is coaching-only. (Tab URLs are only visible for tinder — the
 * host permission — so this needs no "tabs" permission.)
 */
export const useTinderOpen = () => {
  const [open, setOpen] = useState<boolean | null>(null);

  useEffect(() => {
    const check = () =>
      void chrome.tabs
        .query({ url: ["https://tinder.com/*", "https://*.tinder.com/*"] })
        .then((tabs) => setOpen(tabs.some((tab) => isTinder(tab.url))));
    check();
    chrome.tabs.onUpdated.addListener(check);
    chrome.tabs.onRemoved.addListener(check);
    return () => {
      chrome.tabs.onUpdated.removeListener(check);
      chrome.tabs.onRemoved.removeListener(check);
    };
  }, []);

  return open;
};
