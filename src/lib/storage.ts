/** Typed chrome.storage.local wrapper — the single persistence layer. */

export interface AutomationState {
  /** Master switch — pauses everything (drafts, swipes, sending). */
  paused: boolean;
}

export type Provider = "builtin" | "ollama" | "openai";

export interface Settings {
  /** AI provider preference: auto tries built-in → ollama → openai. */
  aiProvider: "auto" | Provider;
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
  /** Dates the user logged so far (tapped "+1 date"). */
  datesDone?: number;
  deadline: string; // ISO date
  createdAt: number;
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

export interface Conversation {
  /** tinder match id from the thread URL — stable identity. */
  matchId: string;
  name: string;
  messages: Message[];
  updatedAt: number;
  /** Local, deterministic triage — recomputed on every sync. */
  triage?: Triage;
  /** Scam markers detected in the last inbound message. */
  flags?: string[];
  /** AI profile — generated on demand in the panel. */
  insight?: Insight;
  /** Latest drafted reply — dropped when new messages arrive. */
  draft?: { text: string; at: number };
}

export interface AutoSwipeState {
  enabled: boolean;
  liked: number;
  passed: number;
  lastAction: string | null;
  status: "idle" | "running" | "cap" | "noProfiles" | "paused";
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
  lastAction: null,
  status: "idle",
};

export const DEFAULT_AUTOMATION: AutomationState = { paused: false };

export const KEYS = {
  settings: "settings",
  goal: "goal",
  conversations: "conversations",
  autoSwipe: "autoSwipe",
  automation: "automation",
} as const;

export const storage = {
  getSettings: () => getMerged(KEYS.settings, DEFAULT_SETTINGS),
  setSettings: (patch: Partial<Settings>) =>
    merge(KEYS.settings, patch, DEFAULT_SETTINGS),
  getGoal: () => get<Goal | null>(KEYS.goal, null),
  setGoal: (goal: Goal) => set(KEYS.goal, goal),
  clearGoal: () => chrome.storage.local.remove(KEYS.goal),
  getConversations: () => get<Conversation[]>(KEYS.conversations, []),
  setConversations: (conversations: Conversation[]) =>
    set(KEYS.conversations, conversations),
  /** Fresh read-modify-write of one thread (keeps concurrent writers' changes). */
  updateConversation: async (
    matchId: string,
    patch: (c: Conversation) => Conversation,
  ) => {
    const conversations = await get<Conversation[]>(KEYS.conversations, []);
    await set(
      KEYS.conversations,
      conversations.map((c) => (c.matchId === matchId ? patch(c) : c)),
    );
  },
  /** Insert-or-update one thread on a fresh read (sync uses this). */
  upsertConversation: async (
    matchId: string,
    next: (c: Conversation | undefined) => Conversation,
  ) => {
    const conversations = await get<Conversation[]>(KEYS.conversations, []);
    const updated = next(conversations.find((c) => c.matchId === matchId));
    await set(KEYS.conversations, [
      ...conversations.filter((c) => c.matchId !== matchId),
      updated,
    ]);
  },
  /** Saves a draft only if the thread hasn't moved on since it was drafted. */
  setDraft: (matchId: string, text: string, forMessageCount: number) =>
    storage.updateConversation(matchId, (c) =>
      c.messages.length === forMessageCount && !c.flags?.length
        ? { ...c, draft: { text, at: Date.now() } }
        : c,
    ),
  getAutoSwipe: () => getMerged(KEYS.autoSwipe, DEFAULT_AUTO_SWIPE),
  setAutoSwipe: (patch: Partial<AutoSwipeState>) =>
    merge(KEYS.autoSwipe, patch, DEFAULT_AUTO_SWIPE),
  getAutomation: () => getMerged(KEYS.automation, DEFAULT_AUTOMATION),
  setAutomation: (patch: Partial<AutomationState>) =>
    merge(KEYS.automation, patch, DEFAULT_AUTOMATION),
};

async function get<T>(key: string, fallback: T): Promise<T> {
  const result = await chrome.storage.local.get(key);
  return (result[key] as T | undefined) ?? fallback;
}

/** Saved object over defaults, so new fields get their default value. */
async function getMerged<T extends object>(key: string, defaults: T): Promise<T> {
  return { ...defaults, ...(await get<Partial<T>>(key, {})) };
}

async function set(key: string, value: unknown): Promise<void> {
  await chrome.storage.local.set({ [key]: value });
}

async function merge<T extends object>(
  key: string,
  patch: Partial<T>,
  defaults: T,
): Promise<void> {
  await set(key, { ...(await getMerged(key, defaults)), ...patch });
}
