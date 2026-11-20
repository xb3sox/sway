import { useEffect, useMemo, useState } from "react";

import { isRtl, translatorFor, type Locale } from "./i18n";
import { storage } from "./storage";

import type {
  AutoSwipeState,
  Conversation,
  Goal,
  Settings,
} from "./storage";

/** Subscribes to a chrome.storage-backed value. */
function useWatch<T>(key: string, fallback: T): T {
  const [value, setValue] = useState<T>(fallback);

  useEffect(() => {
    void chrome.storage.local.get(key).then((result) => {
      setValue((result[key] as T | undefined) ?? fallback);
    });

    const listener = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string,
    ) => {
      if (area === "local" && changes[key]) {
        setValue(changes[key]?.newValue as T);
      }
    };

    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fallback is a stable module constant
  }, [key]);

  return value;
}

export const useSettings = (): Settings =>
  useWatch<Settings>("settings", {
    aiProvider: "auto",
    ollamaUrl: "http://localhost:11434",
    ollamaModel: "qwen2.5:7b",
    openaiBaseUrl: "https://api.openai.com/v1",
    openaiKey: "",
    openaiModel: "gpt-4o-mini",
    locale: "en",
    voice: { tone: "warm", formality: "casual", humor: "light", emoji: "occasional" },
    boundaries: [],
    autoSend: false,
    autoSwipeCap: 50,
  });

export const useGoal = (): Goal | null => useWatch<Goal | null>("goal", null);

export const useConversations = (): Conversation[] =>
  useWatch<Conversation[]>("conversations", []);

export const useAutoSwipe = (): AutoSwipeState =>
  useWatch<AutoSwipeState>("autoSwipe", {
    enabled: false,
    liked: 0,
    passed: 0,
    cap: 50,
    lastAction: null,
    status: "idle",
  });

export const useT = () => {
  const settings = useSettings();
  const locale = (settings.locale === "ar" ? "ar" : "en") as Locale;
  const t = useMemo(() => translatorFor(locale), [locale]);
  return { t, locale, rtl: isRtl(locale) };
};
