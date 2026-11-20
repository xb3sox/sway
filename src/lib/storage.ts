/** Typed chrome.storage.local wrapper — the single persistence layer. */

export interface AutomationState {
  /** Master switch — pauses everything (drafts, swipes, sending). */
  paused: boolean;
  autoSwipeEnabled: boolean;
}

export interface Settings {
  /** AI provider preference: auto tries built-in → ollama → openai. */
  aiProvider: "auto" | "builtin" | "ollama" | "openai";
  ollamaUrl: string;
  ollamaModel: string;
  openaiBaseUrl: string;
  openaiKey: string;
  openaiModel: string;
  locale: "en" | "ar";
  voice: {
    tone: "warm" | "playful" | "direct" | "thoughtful";
    formality: "casual" | "balanced" | "polished";
    humor: "light" | "dry" | "goofy";
    emoji: "never" | "occasional" | "often";
  };
  boundaries: string[];
  autoSend: boolean;
  autoSwipeCap: number;
}

export interface Goal {
  text: string;
  targetDates: number;
  deadline: string; // ISO date
  createdAt: number;
}

export interface Match {
  /** tinder match id from the thread URL — stable identity. */
  id: string;
  name: string;
  platform: "tinder";
  lastSyncedAt: number;
}

export interface Message {
  role: "me" | "them";
  content: string;
  sentAt?: string;
}

export type TriageCategory =
  | "needs_reply"
  | "awaiting"
  | "stale"
  | "dead"
  | "flagged";

export interface Triage {
  category: TriageCategory;
  reason: string;
  at: number;
}

export interface Insight {
  summary: string;
  interests: string[];
  vibe: string;
  dateIdeas: string[];
  redFlags: string[];
  at: number;
}

export interface MatchInsight {
  summary: string;
  interests: string[];
  vibe: string;
  dateIdeas: string[];
  redFlags: string[];
  at: number;
}

export interface Conversation {
  matchId: string;
  name: string;
  messages: Message[];
  summary?: string;
  updatedAt: number;
  /** Local, deterministic triage — recomputed on every sync. */
  triage?: Triage;
  /** Scam markers detected in the profile or inbound messages. */
  flags?: string[];
  /** AI profile — generated on demand in the panel. */
  insight?: Insight;
  /** Latest drafted reply, ready to copy into tinder. */
  draft?: { text: string; at: number };
}

export interface AutoSwipeState {
  enabled: boolean;
  liked: number;
  passed: number;
  cap: number;
  lastAction: string | null;
  status: "idle" | "running" | "cap" | "noProfiles" | "hidden" | "paused";
}

export const DEFAULT_SETTINGS: Settings = {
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
};

export const DEFAULT_AUTO_SWIPE: AutoSwipeState = {
  enabled: false,
  liked: 0,
  passed: 0,
  cap: 50,
  lastAction: null,
  status: "idle",
};

const KEYS = {
  settings: "settings",
  goal: "goal",
  matches: "matches",
  conversations: "conversations",
  autoSwipe: "autoSwipe",
  suggestion: "suggestion",
  suggestRequest: "suggestRequest",
  automation: "automation",
  insights: "insights",
} as const;

export type Insights = Record<string, { name: string; insight: MatchInsight; at: number }>;

export const storage = {
  getSettings: async (): Promise<Settings> => {
    const [saved, all] = await Promise.all([
      chrome.storage.local.get(KEYS.settings),
      chrome.storage.local.get(null),
    ]);
    return { ...DEFAULT_SETTINGS, ...(saved[KEYS.settings] as Settings | undefined), ...pickLocal(all) };
  },
  setSettings: (patch: Partial<Settings>) =>
    merge(KEYS.settings, patch, DEFAULT_SETTINGS),
  getGoal: <T extends Goal | null>(fallback: T): Promise<T> =>
    get(KEYS.goal, fallback),
  setGoal: (goal: Goal) => set(KEYS.goal, goal),
  clearGoal: () => chrome.storage.local.remove(KEYS.goal),
  getMatches: async (): Promise<Match[]> => get(KEYS.matches, []),
  setMatches: (matches: Match[]) => set(KEYS.matches, matches),
  getConversations: async (): Promise<Conversation[]> =>
    get(KEYS.conversations, []),
  setConversations: (conversations: Conversation[]) =>
    set(KEYS.conversations, conversations),
  getAutoSwipe: (): Promise<AutoSwipeState> =>
    get(KEYS.autoSwipe, DEFAULT_AUTO_SWIPE),
  setAutoSwipe: (patch: Partial<AutoSwipeState>) =>
    merge(KEYS.autoSwipe, patch, DEFAULT_AUTO_SWIPE),
  watchAutoSwipe: (cb: (state: AutoSwipeState) => void) =>
    watch(KEYS.autoSwipe, (value: unknown) => cb(value as AutoSwipeState)),
  setDraft: (matchId: string, text: string) =>
    (async () => {
      const conversations = await get(KEYS.conversations, [] as Conversation[]);
      await set(
        KEYS.conversations,
        conversations.map((c) =>
          c.matchId === matchId ? { ...c, draft: { text, at: Date.now() } } : c,
        ),
      );
    })(),
  setSuggestion: (value: {
    matchName: string;
    suggestions: Array<{ text: string; language?: string }>;
    engine: string;
    generatedAt: number;
    unknown?: boolean;
  }) => set(KEYS.suggestion, value),
  getSuggestion: () =>
    get(KEYS.suggestion, {
      matchName: "",
      suggestions: [],
      engine: "",
      generatedAt: 0,
    }),
  setSuggestRequest: (matchName: string) =>
    set(KEYS.suggestRequest, { matchName, requestedAt: Date.now() }),
  watchSuggestRequest: (cb: () => void) =>
    watch(KEYS.suggestRequest, () => cb()),
  getAutomation: (): Promise<AutomationState> =>
    get(KEYS.automation, { paused: false, autoSwipeEnabled: false }),
  setAutomation: (patch: Partial<AutomationState>) =>
    merge(KEYS.automation, patch, {
      paused: false,
      autoSwipeEnabled: false,
    }),
  watchAutomation: (cb: (state: AutomationState) => void) =>
    watch(KEYS.automation, (value: unknown) =>
      cb(value as AutomationState),
    ),
  getInsights: async (): Promise<Insights> => get(KEYS.insights, {}),
  setInsight: (matchId: string, name: string, insight: MatchInsight) =>
    (async () => {
      const insights = await get<Insights>(KEYS.insights, {});
      await set(KEYS.insights, {
        ...insights,
        [matchId]: { name, insight, at: Date.now() },
      });
    })(),
};

function pickLocal(all: Record<string, unknown>): Partial<Settings> {
  // Settings saved under the merged key win; other roots are separate keys.
  return (all[KEYS.settings] as Partial<Settings> | undefined) ?? {};
}

async function get<T>(key: string, fallback: T): Promise<T> {
  const result = await chrome.storage.local.get(key);
  return (result[key] as T | undefined) ?? fallback;
}

async function set(key: string, value: unknown): Promise<void> {
  await chrome.storage.local.set({ [key]: value });
}

async function merge<T extends object>(
  key: string,
  patch: Partial<T>,
  defaults: T,
): Promise<void> {
  const current = await get<T>(key, defaults);
  await set(key, { ...defaults, ...current, ...patch });
}

function watch(key: string, cb: (value: unknown) => void): () => void {
  const listener = (
    changes: Record<string, chrome.storage.StorageChange>,
    area: string,
  ) => {
    if (area === "local" && changes[key]) {
      cb(changes[key]?.newValue);
    }
  };

  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}
