import { useCallback, useEffect, useMemo, useState } from "react";
import { storage as browserStorage } from "wxt/utils/storage";

import { useTranslation } from "@workspace/i18n";

import { useLocale } from "~/lib/i18n";

import { toMarks } from "./cloud-marks";
import { NAMESPACE, isRtl, toLocale } from "./i18n";
import { platformFor, platformTabUrls } from "./platforms";
import { storage } from "./storage";
import {
  DEFAULT_AUTO_SWIPE,
  DEFAULT_AUTOMATION,
  DEFAULT_SETTINGS,
  DEFAULT_KILL_SWITCHES,
  KEYS,
  forSite,
  hasAuto,
  normalizeSettings,
  regionAllows,
  withoutAuto,
} from "./storage";
import { EMPTY_TASTE } from "./taste";

import type { CLOUD_MARKS, CloudMarks } from "./cloud-marks";
import type { Locale } from "./i18n";
import type { TinderPrefs } from "./prefs";
import type { SendRecords } from "./sends";
import type {
  AutoHold,
  AutomationState,
  AutoRegion,
  AutoSwipeState,
  Conversation,
  Goal,
  KillSwitches,
  Profile,
  Activity,
  Outbox,
  Settings,
  SiteView,
  TinderChanged,
} from "./storage";
import type { Taste } from "./taste";

/** Subscribes to a stored value; objects are merged over their defaults. */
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
    browserStorage
      .getItem(`local:${key}`)
      .then((raw) => changed || apply(raw))
      .catch((error: unknown) => console.warn(`[yovlo] read ${key}`, error));

    return browserStorage.watch(`local:${key}`, (raw) => {
      changed = true;
      apply(raw);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fallback is a module constant
  }, [key]);

  return value;
}

const NO_CONVERSATIONS: Conversation[] = [];

let migrated = false;

/** The server's last answer for this country, as the background stored it. */
export const useAutoRegion = () =>
  useWatch<AutoRegion | null>(KEYS.autoRegion, null);

/** Automatic actions are offered here, by the server's last answer. */
export const useRegionAllows = () => {
  const region = useAutoRegion();
  const [isAllowed, setIsAllowed] = useState(false);
  useEffect(() => {
    const check = () => setIsAllowed(regionAllows(region));
    check();
    // An answer also runs out while the panel stays open.
    const timer = setInterval(check, 30_000);
    return () => clearInterval(timer);
  }, [region]);
  return isAllowed;
};
export const useCopilotNotice = () =>
  useWatch<boolean>(KEYS.copilotNotice, false);

/**
 * Settings as they apply here: outside the countries with automatic actions
 * the panel shows what really runs (Copilot), like storage.getSettings.
 */
export const useSettings = () => {
  const saved = useSavedSettings();
  const isAllowed = useRegionAllows();
  return useMemo(
    () =>
      isAllowed || !hasAuto(saved.actions)
        ? saved
        : { ...saved, actions: withoutAuto(saved.actions) },
    [saved, isAllowed],
  );
};

/** Settings as the user saved them (provider order filled in). */
export const useSavedSettings = () => {
  const raw = useWatch<Settings>(KEYS.settings, DEFAULT_SETTINGS);
  useEffect(() => {
    // One read runs the stored-settings migration (old single API key).
    if (!migrated) void storage.getSettings();
    migrated = true;
  }, []);
  return useMemo(() => normalizeSettings(raw), [raw]);
};
export const useGoal = () => useWatch<Goal | null>(KEYS.goal, null);
export const useConversations = () =>
  useWatch<Conversation[]>(KEYS.conversations, NO_CONVERSATIONS);
/** The site the panel shows ("all" until the user picks one). */
export const useSiteView = () => useWatch<SiteView>(KEYS.siteView, "all");
export const setSiteView = (view: SiteView) =>
  browserStorage.setItem(`local:${KEYS.siteView}`, view);
/** Chats of the site in view: each site's matches and chats stay apart. */
export const useSiteConversations = () => {
  const list = useConversations();
  const view = useSiteView();
  return useMemo(() => forSite(list, view), [list, view]);
};
export const useAutoSwipe = () =>
  useWatch<AutoSwipeState>(KEYS.autoSwipe, DEFAULT_AUTO_SWIPE);
export const useAutomation = () =>
  useWatch<AutomationState>(KEYS.automation, DEFAULT_AUTOMATION);

const NO_ACTIVITY: Activity[] = [];
export const useActivity = () =>
  useWatch<Activity[]>(KEYS.activity, NO_ACTIVITY);
export const useKillSwitches = () =>
  useWatch<KillSwitches>(KEYS.killSwitches, DEFAULT_KILL_SWITCHES);
export const useTinderChanged = () =>
  useWatch<TinderChanged | null>(KEYS.tinderChanged, null);
const NO_SENDS: Record<string, string[]> = {};
/** What the user tapped Send on, per chat (see KEYS.manualSends). */
export const useManualSends = () => useWatch(KEYS.manualSends, NO_SENDS);

const NO_RECORDS: SendRecords = {};
/** What went out per chat (see KEYS.sends). */
export const useSends = () => useWatch<SendRecords>(KEYS.sends, NO_RECORDS);

export const useOutbox = () => useWatch<Outbox | null>(KEYS.outbox, null);
export const useAutoHold = () => useWatch<AutoHold | null>(KEYS.autoHold, null);
export const useProfile = () => useWatch<Profile | null>(KEYS.profile, null);
export const useTinderPrefs = () =>
  useWatch<TinderPrefs | null>(KEYS.tinderPrefs, null);
export const useTaste = () => useWatch<Taste>(KEYS.taste, EMPTY_TASTE);
/** null = no AI call made yet; false = last call found no provider. */
export const useAiOk = () => useWatch<boolean | null>(KEYS.aiOk, null);
/** The signed-in plan includes YOVLO Cloud (mirrored by `useAccount`). */
export const useCloudAi = () => useWatch<boolean>(KEYS.cloudAi, false);
/** The account the mirrored `cloudAi` belongs to. */
export const useCloudAiFor = () =>
  useWatch<string | null>(KEYS.cloudAiFor, null);
/** The account id that opted in to YOVLO Cloud drafts, or null. */
export const useCloudConsent = () =>
  useWatch<string | null>(KEYS.cloudConsent, null);
/** Free Cloud drafts left (mirrored by `useAccount`), or null. */
export const useFreeDrafts = () =>
  useWatch<number | null>(KEYS.freeDrafts, null);
/** The account id that opted in to Cloud for its free drafts, or null. */
export const useFreeConsent = () =>
  useWatch<string | null>(KEYS.freeConsent, null);

/** Accounts with a cloud copy to delete (`pending`) or maybe one (`copies`). */
export const useCloudMarks = (
  key: (typeof CLOUD_MARKS)[keyof typeof CLOUD_MARKS],
) => {
  const raw = useWatch<string | CloudMarks | null>(key, null);
  return useMemo(() => toMarks(raw), [raw]);
};

export const useT = () => {
  const { t, i18n } = useTranslation(NAMESPACE);
  const locale = toLocale(i18n.language);
  return { t, locale, rtl: isRtl(locale) };
};

/**
 * The extension-wide locale (shared cookie, same as the web app) is the
 * source of truth; YOVLO mirrors it into settings for the content script.
 */
export const useSetLocale = () => {
  const { change } = useLocale();
  return useCallback(
    async (locale: Locale) => {
      await change(locale);
      await storage.setSettings({ locale });
    },
    [change],
  );
};

/** Keeps `settings.locale` in step with the extension locale. */
export const useLocaleMirror = () => {
  const { locale } = useT();
  const settings = useSettings();
  useEffect(() => {
    if (settings.locale !== locale) void storage.setSettings({ locale });
  }, [locale, settings.locale]);
};

/** URLs of the open tinder tabs; null until the first check. */
const useTinderTabs = () => {
  const [urls, setUrls] = useState<string[] | null>(null);

  useEffect(() => {
    const check = () =>
      void chrome.tabs
        .query({ url: platformTabUrls() })
        .then((tabs) =>
          setUrls(
            tabs.flatMap((tab) =>
              tab.url && platformFor(tab.url) ? [tab.url] : [],
            ),
          ),
        );
    check();
    chrome.tabs.onUpdated.addListener(check);
    chrome.tabs.onRemoved.addListener(check);
    return () => {
      chrome.tabs.onUpdated.removeListener(check);
      chrome.tabs.onRemoved.removeListener(check);
    };
  }, []);

  return urls;
};

/**
 * Is a tinder tab open in this browser? Automation runs there; without
 * one YOVLO is coaching-only. (Tab URLs are only visible for tinder — the
 * host permission — so this needs no "tabs" permission.)
 */
export const useTinderOpen = () => {
  const urls = useTinderTabs();
  return urls && urls.length > 0;
};

/**
 * Tinder shows its login page: the content script's flag, trusted only
 * while no tinder tab is inside /app (signed in). So a second tab, a
 * closed tab or an orphaned script never leaves a stale "Log in".
 */
export const useTinderLoggedOut = () => {
  const urls = useTinderTabs();
  const flag = useWatch<boolean>(KEYS.tinderLoggedOut, false);
  const inApp = urls?.some((url) => new URL(url).pathname.startsWith("/app"));
  return flag && urls !== null && !inApp;
};
