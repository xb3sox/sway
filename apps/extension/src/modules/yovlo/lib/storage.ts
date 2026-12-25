/** Typed wrapper over WXT storage (local area): YOVLO's single persistence layer. */

import { storage as browserStorage } from "wxt/utils/storage";

import { Message as RuntimeMessage, sendMessage } from "~/lib/messaging";

import { SITES } from "./platforms/sites";
import { DEFAULT_PREFS } from "./prefs";
import {
  DEFAULT_ORDER,
  OLLAMA_URL,
  OWN_URL,
  isPreset,
  migrateLegacyKey,
} from "./providers";
import {
  clearKeys,
  getGuarded,
  getKeys,
  getUrls,
  isTrusted,
  setGuarded,
  setKeys,
  setUrls,
} from "./secrets";
import { EMPTY_TASTE, forget, learnSwipe } from "./taste";

import type { AskWay } from "./ask";
import type { PlatformId } from "./platforms";
import type { Preferences, TinderPrefs } from "./prefs";
import type { PresetId, Provider, ProviderConfig } from "./providers";
import type { SendLog, SendRecords } from "./sends";
import type { Signal, Taste, Trait } from "./taste";

export type { Provider } from "./providers";

export interface AutomationState {
  /** Master switch — pauses everything (drafts, swipes, sending). */
  paused: boolean;
  /** Last Pause tap: a panel Send queued before it is never sent. */
  pausedAt?: number;
  /** Set by each Resume (see Asked). */
  asked?: string;
}

/**
 * A new id each time something automatic is turned on, saved in the same write
 * as that change. It runs only once a check of the kill switches and region
 * that started after it is done: that check lists the id (KEYS.checkedFor).
 * No id: it was on before ids existed, so nothing waits.
 */
export interface Asked {
  auto?: string;
  photos?: string;
}

export type Mode = "copilot" | "autopilot";

/** auto = YOVLO does it · ask = YOVLO prepares it, you approve · off = never. */
export type Level = "auto" | "ask" | "off";

/** What YOVLO may do on its own. A mode is just a preset of these. */
export interface Actions {
  swipe: "auto" | "off";
  /** First messages and replies. */
  chat: Level;
  followUp: Level;
  askOut: Level;
}

export const MODES: Record<Mode, Actions> = {
  copilot: { swipe: "off", chat: "ask", followUp: "ask", askOut: "ask" },
  autopilot: { swipe: "auto", chat: "auto", followUp: "auto", askOut: "ask" },
};

/** Any "auto" (Autopilot, auto-swipe) asks once for the Tinder risk checkbox. */
export const needsRiskAck = (riskAccepted: boolean, actions: Actions) =>
  !riskAccepted && Object.values(actions).includes("auto");

/** The user turned every action off: YOVLO does nothing by itself. */
export const isAllOff = (actions: Actions) =>
  Object.values(actions).every((level) => level === "off");

/** Automation switched off remotely: nothing runs on its own, "auto" becomes "ask". */
export const withoutAuto = (actions: Actions): Actions => ({
  swipe: "off",
  chat: actions.chat === "auto" ? "ask" : actions.chat,
  followUp: actions.followUp === "auto" ? "ask" : actions.followUp,
  askOut: actions.askOut === "auto" ? "ask" : actions.askOut,
});

export const hasAuto = (actions: Actions) =>
  Object.values(actions).some((level) => level === "auto");

/** A selector the Tinder DOM canary checks (a fixed label, safe for analytics). */
export type BrokenSelector = "main" | "composer" | "thread";

/** Tinder's markup no longer matches YOVLO's selectors: auto is paused. */
export interface TinderChanged {
  /** The first selector that failed. */
  which: BrokenSelector;
  /** When auto paused (ms). */
  at: number;
  /** Every selector still failing: each must pass before auto resumes. */
  failing: BrokenSelector[];
}

/** Remote kill switches; `true` = allowed (the default). */
export interface KillSwitches {
  automation: boolean;
  photos: boolean;
}

export const DEFAULT_KILL_SWITCHES: KillSwitches = {
  automation: true,
  photos: true,
};

/** The server's last answer: are automatic actions offered in this country? */
export interface AutoRegion {
  allowed: boolean;
  /** When the server last said so (ms). */
  at: number;
}

/**
 * How long a "yes" holds without a new one. The background asks every minute,
 * so an hour rides out a network error or a server restart, and still ends
 * soon for someone who travelled into the EU, EEA or UK.
 */
export const REGION_TRUST_MS = 60 * 60_000;
/** A repeated yes is saved again only this often (each save is an event). */
const REGION_RESAVE_MS = 10 * 60_000;

/**
 * A "no" this recent was said where the user is now. An older one may be from
 * a trip: it still stops automation, but never changes the saved mode.
 */
const REGION_FRESH_MS = 2 * 60_000;
export const isFreshNo = (region: AutoRegion | null, now = Date.now()) =>
  region?.allowed === false &&
  now >= region.at &&
  now - region.at < REGION_FRESH_MS;

/** No answer yet, a "no", or a "yes" that is too old: nothing runs by itself. */
export const regionAllows = (region: AutoRegion | null, now = Date.now()) =>
  region?.allowed === true &&
  now >= region.at &&
  now - region.at < REGION_TRUST_MS;

/**
 * What a switched-off flag changes in the settings, or null when nothing
 * does. Automation off: nothing runs on its own ("auto" becomes "ask").
 */
export const killSwitchPatch = (
  settings: Pick<Settings, "actions" | "usePhotos">,
  flags: KillSwitches,
): Partial<Settings> | null => {
  const patch: Partial<Settings> = {
    ...(!flags.automation &&
      hasAuto(settings.actions) && { actions: withoutAuto(settings.actions) }),
    ...(!flags.photos && settings.usePhotos && { usePhotos: false }),
  };
  return Object.keys(patch).length ? patch : null;
};

/** The preset these actions match, or "custom". */
export const modeOf = (actions: Actions): Mode | "custom" =>
  (Object.keys(MODES) as Mode[]).find((m) =>
    (Object.keys(actions) as (keyof Actions)[]).every(
      (k) => MODES[m][k] === actions[k],
    ),
  ) ?? "custom";

/** Settings only extension pages may set (see setSettings). */
export type Guarded = Partial<
  Pick<
    Settings,
    "actions" | "aiOrder" | "aiProvider" | "ollamaUrl" | "providers"
  >
>;

export interface Settings {
  /** "auto" tries `aiOrder` (set-up providers only); or one pinned provider. */
  aiProvider: "auto" | Provider;
  /** The user's fallback order for "auto". */
  aiOrder: Provider[];
  /** Hosted / LM Studio providers the user added, each with its own key. */
  providers: Partial<Record<PresetId, ProviderConfig>>;
  ollamaUrl: string;
  ollamaModel: string;
  locale: "en" | "ar" | "es";
  /** Drafts always sound like the user; a flavor adds a mood on top ("mine" = none). */
  tone: Flavor;
  /** The goal: what the user is looking for. */
  intent: "casual" | "serious" | "open";
  /** The goal in the user's own words (optional), for swipes and drafts. */
  goalNote: string;
  /** Who the user wants to meet, on top of Tinder's own settings. */
  prefs: Preferences;
  /** Auto-swipe follows the taste learned from the user's own swipes. */
  useTaste: boolean;
  /** The user's own notes on how drafts should sound; they override the learned style. */
  styleNotes: string;
  /** How the user likes to take a chat further; YOVLO suggests per match. */
  askWay: AskWay;
  /** The user's own handles, offered when asking for theirs (optional). */
  handles: { snapchat: string; instagram: string };
  boundaries: string[];
  /** First-run setup finished. */
  onboarded: boolean;
  /** The user confirmed they are 18 or older (first run). */
  adult: boolean;
  /** The user ticked once that automation may get their Tinder account limited. */
  riskAccepted: boolean;
  /** Data disclosure version the user accepted (0 = never); see `disclosure.ts`. */
  disclosureAccepted: number;
  /** Per-action permissions; the engine reads only these. */
  actions: Actions;
  /** Max auto-swipes per day. */
  autoSwipeCap: number;
  /** Who autopilot messages: new matches (openers), ongoing chats, or both. */
  autoTo: AutoTo;
  /** Tinder Explore categories auto-swipe visits when the main stack runs out. */
  exploreHubs: string[];
  /** Super Likes auto-swipe may use per day on top-fit cards (0 = never). Free ones only. */
  superLikes: number;
  /** Opt-in: a match's main photo informs openers (never judges looks). */
  usePhotos: boolean;
  /** Opt-in: goal, dates and activity (no names, no chats) sync to the account. */
  cloudSync: boolean;
  /** The account that turned `cloudSync` on; no other one syncs. */
  cloudSyncFor?: string;
  /** Written only by the storage itself; a patch can't set it. */
  asked?: Asked;
}

export interface Goal {
  text: string;
  targetDates: number;
  /** Dates the user logged so far (tapped "+1 date"). */
  datesDone?: number;
  deadline: string; // ISO date
  createdAt: number;
}

/** The user's own tinder profile, imported read-only from /app/profile. */
export interface Profile {
  name: string;
  lookingFor: string;
  bio: string;
  interests: string[];
  importedAt: number;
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
  /** Thread length when written: notes refresh as the chat grows. */
  messages?: number;
  at: number;
}

export interface Conversation {
  /** The site this chat lives on; missing on data saved before platforms. */
  platform?: PlatformId;
  /** tinder match id from the thread URL — stable identity. */
  matchId: string;
  name: string;
  messages: Message[];
  /** Tinder list's last message, kept until the thread is opened and synced. */
  preview?: Message;
  /** Profile photo URL from tinder's list (shown as the avatar, never downloaded). */
  photo?: string;
  /** What their main photo shows (place, activity), for openers. Opt-in. */
  photoNote?: string;
  updatedAt: number;
  /** Local, deterministic triage — recomputed on every sync. */
  triage?: Triage;
  /** Scam markers detected in the last inbound message. */
  flags?: string[];
  /** AI profile — generated on demand in the panel. */
  insight?: Insight;
  /** Latest drafted reply — dropped when new messages arrive. */
  draft?: {
    text: string;
    at: number;
    kind?: AskWay;
    /** Other ways to say it (the chat screen offers all of them). */
    options?: string[];
    /** The text and chat the model cleared of meeting (`clearedKey`). Local. */
    cleared?: string;
  };
  /** The AI's answer was no use for this chat (`clearedKey`): not asked again
   * until something changes here, or for a while. Local. */
  noDraft?: { chat: string; at: number };
  /** Date journey: a plan was proposed, then confirmed by the user. */
  date?: {
    stage: "proposed" | "confirmed";
    at: number;
    /** Planned day + time (ISO) and place, when planned in YOVLO. */
    when?: string;
    place?: string;
    /** A new time for a date already counted toward the goal. */
    counted?: boolean;
  };
  /** The user asked for a date or a contact (number, Snapchat, Instagram). */
  askedFor?: { way: AskWay; at: number };
  /** The user reviewed the scam flags and marked the thread safe. */
  safe?: boolean;
  /** The user turned autopilot off for this thread. */
  excluded?: boolean;
  /** YOVLO already sent one follow-up in this quiet spell. */
  followedUp?: boolean;
  /** Texts autopilot already typed here (newest last): never typed again. */
  autoTried?: string[];
  /** Texts the user tapped Send on: never autopilot's, whatever happened to them. */
  manual?: string[];
}

export type AutoTo = "both" | "new" | "replies";

export interface AutoSwipeState {
  lastAction: string | null;
  status: "idle" | "running" | "cap" | "noProfiles" | "paused" | "outOfLikes";
  /** Tinder said the free likes ran out: no auto-swipe before this time. */
  likesOutUntil?: number;
  /** Explore categories already swiped through, by day (YYYY-MM-DD). */
  hubsDone?: Record<string, string>;
}

export const DEFAULT_SETTINGS: Settings = {
  aiProvider: "auto",
  ollamaUrl: OLLAMA_URL,
  ollamaModel: "",
  aiOrder: DEFAULT_ORDER,
  providers: {},
  locale: "en",
  tone: "mine",
  intent: "open",
  goalNote: "",
  prefs: DEFAULT_PREFS,
  useTaste: true,
  styleNotes: "",
  askWay: "date",
  handles: { snapchat: "", instagram: "" },
  boundaries: [],
  onboarded: false,
  adult: false,
  riskAccepted: false,
  disclosureAccepted: 0,
  actions: MODES.copilot,
  autoSwipeCap: 50,
  autoTo: "both",
  exploreHubs: [],
  superLikes: 0,
  usePhotos: false,
  cloudSync: false,
};

export const DEFAULT_AUTO_SWIPE: AutoSwipeState = {
  lastAction: null,
  status: "idle",
};

/** A mood on top of the user's own voice. */
export const FLAVORS = [
  "mine",
  "playful",
  "flirty",
  "spicy",
  "funny",
  "romantic",
  "confident",
  "chill",
] as const;
export type Flavor = (typeof FLAVORS)[number];

/** Tones from older versions, mapped to today's flavors. */
const LEGACY_TONE: Record<string, Flavor> = {
  friendly: "chill",
  witty: "funny",
  respectful: "mine",
};

export const flavorOf = (tone: string): Flavor =>
  FLAVORS.find((f) => f === tone) ?? LEGACY_TONE[tone] ?? "mine";

export interface Stats {
  /** Last drafts the user rejected — the AI is told not to write like this. */
  disliked: string[];
  /** Drafts the user rewrote before sending (what YOVLO wrote → what they sent). */
  edits: Array<{ from: string; to: string }>;
  /** Which of the three options the user sends: direct, playful, warm. */
  angles: [number, number, number];
}

export const DEFAULT_STATS: Stats = {
  disliked: [],
  edits: [],
  angles: [0, 0, 0],
};

export type ActivityKind =
  | "like"
  | "superLike"
  | "pass"
  | "sent"
  | "followUp"
  | "invite"
  | "date";

/** One thing YOVLO or the user did — the source of Recent activity + Insights. */
export interface Activity {
  kind: ActivityKind;
  name: string;
  /** Sends only: which chat (two matches can share a name). Never uploaded. */
  matchId?: string;
  at: number;
  /** Sends only: what triggered it (a panel tap or an auto permission). */
  via?: "panel" | "auto";
  /** Panel sends only: YOVLO's draft as written, edited, or the user's own. */
  as?: SentAs;
}

/** How a panel Send relates to YOVLO's draft (a fixed label, never the text). */
export type SentAs = "asis" | "edited" | "own";

const ACTIVITY_MAX = 300;

/** Newest first, capped. Pure, so it's testable. */
export const appendActivity = (log: Activity[], entry: Activity) =>
  [entry, ...log].slice(0, ACTIVITY_MAX);

/** Activity newer than `since`, counted per kind + trigger. Pure, so it's testable. */
export const countSince = (log: Activity[], since: number) => {
  const counts = new Map<
    string,
    { kind: string; via: string; count: number }
  >();
  for (const entry of log) {
    if (entry.at <= since) continue;
    const via = entry.via ?? "user";
    const key = `${entry.kind}:${via}`;
    const row = counts.get(key) ?? { kind: entry.kind, via, count: 0 };
    counts.set(key, { ...row, count: row.count + 1 });
  }
  return [...counts.values()];
};

/** What sync uploads: dashboard data only. Names, chats and memory never leave. */
/** The site data from before platforms (all Tinder) belongs to. */
const LEGACY_PLATFORM: PlatformId = "tinder";

/** Which site's matches and chats the panel shows. */
export type SiteView = PlatformId | "all";

/** Chats of the site in view (all of them for "all"); old chats are Tinder's. */
export const forSite = (list: Conversation[], view: SiteView) =>
  // An id this build doesn't know (a removed site, a downgrade) shows all.
  view === "all" || !(view in SITES)
    ? list
    : list.filter((c) => (c.platform ?? LEGACY_PLATFORM) === view);

/**
 * Migration: stamps chats saved before platforms with Tinder, so every
 * chat is keyed by (platform, matchId). Same array back when nothing changed.
 */
export const withPlatform = (list: Conversation[]): Conversation[] =>
  list.every((c) => c.platform)
    ? list
    : list.map((c) => (c.platform ? c : { ...c, platform: LEGACY_PLATFORM }));

export const toSnapshot = (
  goal: Goal | null,
  conversations: Conversation[],
  activity: Activity[],
) => ({
  goal: goal
    ? {
        targetDates: goal.targetDates,
        datesDone: goal.datesDone ?? 0,
        deadline: goal.deadline,
        createdAt: goal.createdAt,
      }
    : null,
  // Newest 200 (the API's cap).
  dates: conversations
    .flatMap((c) =>
      c.date
        ? [
            {
              stage: c.date.stage,
              at: c.date.at,
              // The time, never the place: where they meet stays on this device.
              ...(c.date.when && { when: c.date.when }),
            },
          ]
        : [],
    )
    .sort((a, b) => b.at - a.at)
    .slice(0, 200),
  // The dashboard counts a Super Like as a like (same API, no new kind).
  activity: activity.map(({ kind, at, via }) => ({
    kind: kind === "superLike" ? ("like" as const) : kind,
    at,
    ...(via && { via }),
  })),
});

/** A new plan moves a counted date that hasn't happened yet; after it, it's a new date. */
const isRescheduled = (date: Conversation["date"], now: number) =>
  date?.stage === "confirmed"
    ? !(date.when && Date.parse(date.when) <= now)
    : date?.counted === true;

export const DEFAULT_AUTOMATION: AutomationState = { paused: false };

/** Usage-sharing opt-in, read by the analytics and crash-report packages. */
export const CONSENT_KEY = "telemetryConsent";

export const KEYS = {
  settings: "settings",
  /** The site the panel shows (a platform id, or "all"). Local only. */
  siteView: "siteView",
  goal: "goal",
  conversations: "conversations",
  autoSwipe: "autoSwipe",
  automation: "automation",
  profile: "profile",
  /** Tinder's discovery settings (age, distance, who), read from /app/settings. */
  tinderPrefs: "tinderPrefs",
  /** The tinder tab shows its login page (true) or the app (false). Local only. */
  tinderLoggedOut: "tinderLoggedOut",
  /** Traits of the people the user likes / skips by hand. */
  taste: "taste",
  /** The panel asked the tinder tab to open an Explore hub by name. */
  hubRequest: "hubRequest",
  /** Hub name → its page path, learned on visit, for opening it directly. */
  hubPaths: "hubPaths",
  /** Last AI call result — drives the "connect AI" banner. */
  aiOk: "aiOk",
  /** Outcome counters + rejected drafts (learning from corrections). */
  stats: "stats",
  /** A message the user tapped Send on in the panel, for the tinder tab to send. */
  outbox: "outbox",
  /**
   * Texts the user tapped Send on, per chat: autopilot never sends them on
   * its own. Its own key, written only by the background (with the outbox),
   * so a conversation update from another context can't erase it.
   */
  manualSends: "manualSends",
  /**
   * What went out per chat, by its exact words and time (see sends.ts):
   * written only by the background. Local, never synced.
   */
  sends: "sends",
  /** The chat the panel just opened, so the tinder tab can correct a bad landing. */
  opening: "opening",
  /** Autopilot's next send, shown in the panel with a few seconds to cancel. */
  autoHold: "autoHold",
  /** What happened, newest first (Recent activity, Insights, daily swipe cap). */
  activity: "activity",
  /** Newest activity already sent to analytics (counts only, never names). */
  trackedAt: "trackedAt",
  /** When usage stats were last turned on: nothing older is ever sent. */
  optedInAt: "optedInAt",
  /** The signed-in user's plan includes YOVLO Cloud (checked by the panel). */
  cloudAi: "cloudAi",
  /** The account `cloudAi` was last checked for. */
  cloudAiFor: "cloudAiFor",
  cloudPause: "cloudPause",
  /**
   * Opt-in for YOVLO Cloud drafts: the id of the account that turned it on.
   * Its own key (not in settings) so no stale settings write can restore it.
   */
  cloudConsent: "cloudConsent",
  /** Free Cloud drafts the account has left; null: none are offered. */
  freeDrafts: "freeDrafts",
  /**
   * The same opt-in, given while only free drafts were on offer. Its own key:
   * a plan bought later must not start Autopilot on Cloud by itself.
   */
  freeConsent: "freeConsent",
  /**
   * Remote flags as last read by the background. Applied on every settings
   * read, so the Tinder tab stops on its next tick, panel open or not.
   */
  killSwitches: "killSwitches",
  /** The server's last answer for this country (AutoRegion), applied like them. */
  autoRegion: "autoRegion",
  /** Which turned-on settings the last finished check was for (see Asked). */
  checkedFor: "checkedFor",
  /** When the background last asked for the kill switches (ms). */
  flagsCheckedAt: "flagsCheckedAt",
  /** Autopilot was set back to Copilot here: the panel says why until dismissed. */
  copilotNotice: "copilotNotice",
  /**
   * Set by the Tinder tab's DOM canary; applied like the automation kill
   * switch on every settings read. Cleared once Tinder reads fine again.
   */
  tinderChanged: "tinderChanged",
  /** Tester survey: first panel use, and when it was answered or dismissed. */
  survey: "survey",
} as const;

/** Tester survey clock: shown once, about 7 days after the first panel use. */
export interface SurveyState {
  firstUsedAt?: number;
  /** Answered or dismissed: never shown again. */
  doneAt?: number;
}

export interface Outbox {
  /** A planned invitation only becomes a proposal once delivery is observed. */
  plan?: { when: string; place: string };
  /** Unique per Send: two Sends at the same millisecond stay apart. */
  id?: string;
  matchId: string;
  text: string;
  at: number;
  /** Tinder didn't take it: shown as "not sent", never retried. */
  failed?: boolean;
  /** Typing started: one try only, so a later tick never sends it twice. */
  tried?: boolean;
  /** Logged with the send once Tinder shows it (tester metrics). */
  as?: SentAs;
}

export interface Opening {
  matchId: string;
  at: number;
}

/** Automatic drafting leaves a failing YOVLO Cloud alone until `until`. */
export interface CloudPause {
  /** How long this pause is; the next one doubles it. */
  wait: number;
  until: number;
}

/** Autopilot will type `text` in this chat once its cancel window is over. */
export interface AutoHold {
  matchId: string;
  text: string;
  /** When the window opened. */
  at: number;
  /** The Tinder tab (page load) that opened it: only it sends or drops it. */
  tab?: string;
}

export const storage = {
  /** The saved settings with the kill switches applied (what automation obeys). */
  getSettings: async () => {
    const [settings, flags, changed, region, checkedFor] = await Promise.all([
      storage.getSavedSettings(),
      storage.getKillSwitches(),
      storage.getTinderChanged(),
      storage.getAutoRegion(),
      storage.getCheckedFor(),
    ]);
    // Last: whoever reads Pause next to this call never sees a Resume that
    // this read missed.
    const { asked: resumed } = await storage.getAutomation();
    const isChecked = (id?: string) => !id || checkedFor.includes(id);
    const { auto, photos } = settings.asked ?? {};
    return {
      ...settings,
      ...killSwitchPatch(settings, {
        automation:
          flags.automation &&
          !changed &&
          regionAllows(region) &&
          isChecked(auto) &&
          isChecked(resumed),
        photos: flags.photos && isChecked(photos) && isChecked(resumed),
      }),
    };
  },
  getSavedSettings: async () => {
    const stored = await getMerged(KEYS.settings, DEFAULT_SETTINGS);
    // 0.4 kept one OpenAI-compatible key: give it its own provider slot.
    const moved = migrateLegacyKey(stored, stored.providers);
    if (moved) {
      await set(
        KEYS.settings,
        Object.fromEntries(
          Object.entries({ ...stored, ...moved }).filter(
            ([k]) => !LEGACY_KEYS.has(k),
          ),
        ),
      );
    }
    // After the migration, so an upgrade adopts the migrated settings.
    const settings = await withGuarded({ ...stored, ...moved });
    return withKeys(normalizeSettings(settings));
  },
  /** Provider keys go to the secret store; chrome.storage keeps only `keySet`. */
  setSettings: async (patch: Partial<Settings>) => {
    // The Tinder tab never writes settings itself: the background does, minus
    // where keys go, which AI runs and what runs on its own.
    if (!isTrusted()) {
      await sendMessage(RuntimeMessage.SETTINGS, contentPatch(patch));
      return;
    }
    const { providers } = patch;
    if (!providers) {
      await saveGuarded(patch);
      return mergeSettings(patch);
    }
    // A blank key keeps the saved one unless the user cleared it (keySet:
    // false). Removed providers lose theirs.
    const saved = await getKeys();
    const keys = Object.fromEntries(
      Object.entries(providers).map(([id, c]) => [
        id,
        c?.key || (c?.keySet === false ? "" : (saved[id] ?? "")),
      ]),
    );
    await setKeys(keys);
    await setUrls(urlsOf(providers));
    // After the keys: a heal running in between sees this save's keySet.
    await saveGuarded(patch);
    return mergeSettings({
      ...patch,
      providers: withoutKeys(providers, keys),
    });
  },
  getGoal: () => get<Goal | null>(KEYS.goal, null),
  setGoal: (goal: Goal) => set(KEYS.goal, goal),
  clearGoal: () => browserStorage.removeItem(local(KEYS.goal)),
  /** With each chat's manual Sends merged in (see KEYS.manualSends). */
  getConversations: async () => {
    const [list, manual] = await Promise.all([
      get<Conversation[]>(KEYS.conversations, []).then(withPlatform),
      get<Record<string, string[]>>(KEYS.manualSends, {}),
    ]);
    return list.map((c) => {
      const mine = manual[c.matchId];
      if (!mine?.length) return c;
      const merged = [...new Set([...(c.manual ?? []), ...mine])];
      return { ...c, manual: merged };
    });
  },
  getManualSends: () => get<Record<string, string[]>>(KEYS.manualSends, {}),
  setManualSends: (sends: Record<string, string[]>) =>
    set(KEYS.manualSends, sends),
  getSends: () => get<SendRecords>(KEYS.sends, {}),
  setSends: (sends: SendRecords) => set(KEYS.sends, sends),
  /** Everything the "is it out?" rule reads. */
  getSendLog: async (): Promise<SendLog> => {
    const [sends, outbox, activity] = await Promise.all([
      storage.getSends(),
      storage.getOutbox(),
      storage.getActivity(),
    ]);
    return { sends, outbox, activity };
  },
  /** Serialized read-modify-write of the whole list (same array back = no write). */
  updateConversations: (next: (list: Conversation[]) => Conversation[]) =>
    serial(() =>
      settle(
        KEYS.conversations,
        () => get<Conversation[]>(KEYS.conversations, []),
        (list) => withPlatform(next(withPlatform(list))),
      ),
    ),
  /** Read-modify-write of one thread. */
  updateConversation: (
    matchId: string,
    patch: (c: Conversation) => Conversation,
  ) =>
    storage.updateConversations((list) =>
      list.map((c) => (c.matchId === matchId ? patch(c) : c)),
    ),
  /** Insert-or-update one thread (sync uses this). */
  upsertConversation: (
    matchId: string,
    next: (c: Conversation | undefined) => Conversation,
  ) =>
    storage.updateConversations((list) => [
      ...list.filter((c) => c.matchId !== matchId),
      next(list.find((c) => c.matchId === matchId)),
    ]),
  /** Saves a draft only if the thread hasn't moved on since it was drafted. */
  setDraft: (
    matchId: string,
    text: string,
    forMessageCount: number,
    kind?: AskWay,
    options?: string[],
    cleared?: string,
  ) => {
    const at = Date.now(); // once, so a retried write stays the same
    return storage.updateConversation(matchId, (c) =>
      c.messages.length === forMessageCount && !c.flags?.length
        ? { ...c, draft: { text, at, kind, options, cleared } }
        : c,
    );
  },
  /** A draft was sent (panel or autopilot): logged; a date draft proposes a date. */
  markSent: async (
    c: Conversation,
    followUp: boolean,
    via: "panel" | "auto",
    as?: SentAs,
    plan?: Outbox["plan"],
  ) => {
    const way = plan ? "date" : c.draft?.kind;
    const invite = way === "date";
    await storage.logActivity(
      invite ? "invite" : followUp ? "followUp" : "sent",
      c.name,
      via,
      as,
      c.matchId,
    );
    const at = Date.now();
    await storage.updateConversation(c.matchId, (x) => ({
      ...x,
      followedUp: followUp || x.followedUp,
      askedFor: way ? { way, at } : x.askedFor,
      date: plan
        ? {
            ...plan,
            stage: "proposed",
            at,
            ...(isRescheduled(x.date, at) && { counted: true }),
          }
        : invite && x.date?.stage !== "confirmed"
          ? { ...x.date, stage: "proposed", at }
          : x.date,
    }));
  },
  getActivity: () => get<Activity[]>(KEYS.activity, []),
  logActivity: (
    kind: ActivityKind,
    name: string,
    via?: Activity["via"],
    as?: SentAs,
    matchId?: string,
  ) =>
    serial(async () =>
      set(
        KEYS.activity,
        appendActivity(await get<Activity[]>(KEYS.activity, []), {
          kind,
          name,
          at: Date.now(),
          ...(via && { via }),
          ...(as && { as }),
          ...(matchId && { matchId }),
        }),
      ),
    ),
  /** Wipes everything YOVLO stored; the panel returns to first run. */
  clearAll: async () => {
    await clearKeys();
    // Defaults, not gone: a missing copy means "adopt chrome.storage's".
    await setGuarded(guardedOf(DEFAULT_SETTINGS));
    await browserStorage.removeItems(
      [...Object.values(KEYS), CONSENT_KEY].map((key) => local(key)),
    );
  },
  getStats: () => getMerged(KEYS.stats, DEFAULT_STATS),
  /** Rejects the thread's draft: remembered (last 5) so future drafts avoid it. */
  dislikeDraft: async (matchId: string, text: string) => {
    await serial(async () => {
      const stats = await getMerged(KEYS.stats, DEFAULT_STATS);
      await set(KEYS.stats, {
        ...stats,
        disliked: [...stats.disliked, text].slice(-5),
      });
    });
    await storage.updateConversation(matchId, (c) => ({
      ...c,
      draft: undefined,
    }));
  },
  /** Learns from a send: which option the user picked, and how they edited
   * it. `base` is the option the edit started from (the main draft if unknown). */
  learnFromSend: (draft: Conversation["draft"], sent: string, base?: string) =>
    serial(async () => {
      if (!draft) return;
      const stats = await getMerged(KEYS.stats, DEFAULT_STATS);
      const pick = draft.options?.indexOf(sent) ?? -1;
      const angles: Stats["angles"] = [...stats.angles];
      if (pick >= 0 && pick < 3) angles[pick] = (angles[pick] ?? 0) + 1;
      // A real rewrite, not a typo fix: worth learning from.
      const options = draft.options ?? [draft.text];
      const from = base && options.includes(base) ? base : draft.text;
      const edited =
        pick < 0 && !options.includes(sent) && sent.trim() !== from.trim();
      await set(KEYS.stats, {
        ...stats,
        angles,
        edits: edited
          ? [...stats.edits, { from, to: sent }].slice(-5)
          : stats.edits,
      });
    }),
  /**
   * Date confirmed: advance the thread and count it toward the goal. True only
   * when this call counted it (a second tap or a new time doesn't count again).
   */
  confirmDate: async (matchId: string): Promise<boolean> => {
    let name = "";
    const at = Date.now();
    await storage.updateConversation(matchId, (c) => {
      if (c.date?.stage === "confirmed") return c; // counted once
      if (!c.date?.counted) name = c.name;
      return { ...c, date: { ...c.date, stage: "confirmed", at } };
    });
    if (!name) return false;
    await storage.logActivity("date", name);
    await serial(async () => {
      const goal = await storage.getGoal();
      if (goal)
        await storage.setGoal({
          ...goal,
          datesDone: (goal.datesDone ?? 0) + 1,
        });
    });
    return true;
  },
  getProfile: () => get<Profile | null>(KEYS.profile, null),
  setProfile: (profile: Profile) => set(KEYS.profile, profile),
  getTinderPrefs: () => get<TinderPrefs | null>(KEYS.tinderPrefs, null),
  setTinderPrefs: (prefs: TinderPrefs) => set(KEYS.tinderPrefs, prefs),
  getTinderLoggedOut: () => get<boolean>(KEYS.tinderLoggedOut, false),
  setTinderLoggedOut: (loggedOut: boolean) =>
    set(KEYS.tinderLoggedOut, loggedOut),
  getTaste: () => getMerged(KEYS.taste, EMPTY_TASTE),
  setTaste: (taste: Taste) => set(KEYS.taste, taste),
  /** One of the user's own swipes (never YOVLO's): learn from its traits. */
  learnSwipe: (traits: Trait[], signal: Signal) =>
    serial(async () => {
      const taste = await getMerged(KEYS.taste, EMPTY_TASTE);
      await set(KEYS.taste, learnSwipe(taste, traits, signal));
    }),
  /** The user removed a trait from their taste: forget it for good. */
  forgetTrait: (trait: Trait) =>
    serial(async () => {
      const taste = await getMerged(KEYS.taste, EMPTY_TASTE);
      await set(KEYS.taste, forget(taste, trait));
    }),
  resetTaste: () => set(KEYS.taste, EMPTY_TASTE),
  getHubRequest: () =>
    get<{ hub: string; at: number } | null>(KEYS.hubRequest, null),
  setHubRequest: (request: { hub: string; at: number } | null) =>
    set(KEYS.hubRequest, request),
  getHubPaths: () => get<Record<string, string>>(KEYS.hubPaths, {}),
  setHubPaths: (paths: Record<string, string>) => set(KEYS.hubPaths, paths),
  setAiOk: (ok: boolean | null) => set(KEYS.aiOk, ok),
  getAutoSwipe: () => getMerged(KEYS.autoSwipe, DEFAULT_AUTO_SWIPE),
  setAutoSwipe: (patch: Partial<AutoSwipeState>) =>
    merge(KEYS.autoSwipe, patch, DEFAULT_AUTO_SWIPE),
  /** As the sender and panel see it: a Send queued before a Pause is "not sent". */
  getOutbox: async () =>
    cancelQueued(
      await get<Outbox | null>(KEYS.outbox, null),
      (await storage.getAutomation()).pausedAt,
    ),
  setOutbox: (outbox: Outbox | null) => set(KEYS.outbox, outbox),
  getOpening: () => get<Opening | null>(KEYS.opening, null),
  setOpening: (opening: Opening | null) => set(KEYS.opening, opening),
  getAutoHold: () => get<AutoHold | null>(KEYS.autoHold, null),
  setAutoHold: (hold: AutoHold | null) => set(KEYS.autoHold, hold),
  /** Calls back on every change to the hold; returns the unwatch. */
  watchAutoHold: (cb: (hold: AutoHold | null) => void) =>
    browserStorage.watch<AutoHold | null>(local(KEYS.autoHold), (next) =>
      cb(next ?? null),
    ),
  getCloudAi: () => get<boolean>(KEYS.cloudAi, false),
  setCloudAi: (ok: boolean) => set(KEYS.cloudAi, ok),
  setCloudAiFor: (userId: string | null) => set(KEYS.cloudAiFor, userId),
  getCloudPause: () => get<CloudPause | null>(KEYS.cloudPause, null),
  setCloudPause: (pause: CloudPause | null) => set(KEYS.cloudPause, pause),
  getCloudConsent: () => get<string | null>(KEYS.cloudConsent, null),
  setCloudConsent: (userId: string | null) => set(KEYS.cloudConsent, userId),
  getFreeDrafts: () => get<number | null>(KEYS.freeDrafts, null),
  setFreeDrafts: (left: number | null) => set(KEYS.freeDrafts, left),
  getFreeConsent: () => get<string | null>(KEYS.freeConsent, null),
  setFreeConsent: (userId: string | null) => set(KEYS.freeConsent, userId),
  getTrackedAt: () => get<number>(KEYS.trackedAt, 0),
  setTrackedAt: (at: number) => set(KEYS.trackedAt, at),
  getOptedInAt: () => get<number>(KEYS.optedInAt, 0),
  setOptedInAt: (at: number) => set(KEYS.optedInAt, at),
  getSurvey: () => getMerged<SurveyState>(KEYS.survey, {}),
  setSurvey: (state: SurveyState) => set(KEYS.survey, state),
  getKillSwitches: () => getMerged(KEYS.killSwitches, DEFAULT_KILL_SWITCHES),
  /** Writes only on a change, so a check every minute costs no storage event. */
  setKillSwitches: async (flags: KillSwitches) => {
    if (!same(await storage.getKillSwitches(), flags))
      await set(KEYS.killSwitches, flags);
  },
  getAutoRegion: () => get<AutoRegion | null>(KEYS.autoRegion, null),
  /** Records the server's answer for this country, just received. */
  setAutoRegion: async (allowed: boolean) => {
    const known = await storage.getAutoRegion();
    const age = Date.now() - (known?.at ?? 0);
    // A no is saved every time: only a fresh one may change the saved mode.
    if (!allowed || !known?.allowed || age < 0 || age >= REGION_RESAVE_MS)
      await set(KEYS.autoRegion, { allowed, at: Date.now() });
  },
  /** The ids a check starting now is for (see Asked). */
  getAsked: async () => {
    const [{ asked }, automation] = await Promise.all([
      getMerged(KEYS.settings, DEFAULT_SETTINGS),
      storage.getAutomation(),
    ]);
    return [asked?.auto, asked?.photos, automation.asked].filter(
      (id) => id !== undefined,
    );
  },
  getCheckedFor: () => get<string[]>(KEYS.checkedFor, []),
  setCheckedFor: async (ids: string[]) => {
    if (!same(await storage.getCheckedFor(), ids))
      await set(KEYS.checkedFor, ids);
  },
  getFlagsCheckedAt: () => get<number>(KEYS.flagsCheckedAt, 0),
  setFlagsCheckedAt: (at: number) => set(KEYS.flagsCheckedAt, at),
  setCopilotNotice: (on: boolean) => set(KEYS.copilotNotice, on),
  getTinderChanged: () => get<TinderChanged | null>(KEYS.tinderChanged, null),
  /** Writes only on a change, so a tick every few seconds costs no storage event. */
  setTinderChanged: async (changed: TinderChanged | null) => {
    if (!same(await storage.getTinderChanged(), changed))
      await set(KEYS.tinderChanged, changed);
  },
  getAutomation: () => getMerged(KEYS.automation, DEFAULT_AUTOMATION),
  /**
   * Pausing stamps pausedAt, which cancels any Send queued before it.
   * Resuming asks for a new check (see Asked).
   */
  setAutomation: (patch: Partial<AutomationState>) => {
    // Stamped at the tap when given (a queued Pause keeps its own time).
    const stamped = patch.paused
      ? { ...patch, pausedAt: patch.pausedAt ?? Date.now() }
      : patch;
    return update(KEYS.automation, DEFAULT_AUTOMATION, (value) => {
      const next = { ...value, ...stamped };
      return value.paused && !next.paused
        ? { ...next, asked: crypto.randomUUID() }
        : next;
    });
  },
};

/**
 * A panel Send queued before the last Pause and not yet typed is "not sent"
 * (Try again stays the user's tap), even after Resume. Derived, never written,
 * so Pause can't race the Tinder tab's own writes. One already being typed is
 * left to its own check: it may land.
 */
export const cancelQueued = (
  outbox: Outbox | null,
  pausedAt: number | undefined,
): Outbox | null =>
  outbox &&
  !outbox.failed &&
  !outbox.tried &&
  pausedAt !== undefined &&
  pausedAt >= outbox.at
    ? { ...outbox, failed: true }
    : outbox;

const local = (key: string) => `local:${key}` as const;

async function get<T>(key: string, fallback: T): Promise<T> {
  return (await browserStorage.getItem<T>(local(key))) ?? fallback;
}

/** Saved object over defaults, so new fields get their default value. */
async function getMerged<T extends object>(
  key: string,
  defaults: T,
): Promise<T> {
  return { ...defaults, ...(await get<Partial<T>>(key, {})) };
}

async function set(key: string, value: unknown): Promise<void> {
  await browserStorage.setItem(local(key), value);
}

function update<T extends object>(
  key: string,
  defaults: T,
  change: (value: T) => T,
): Promise<void> {
  return serial(() => settle(key, () => getMerged(key, defaults), change));
}

const merge = <T extends object>(
  key: string,
  patch: Partial<T>,
  defaults: T,
): Promise<void> => update(key, defaults, (value) => ({ ...value, ...patch }));

/** Every settings write: what it turns on gets a new id (see Asked). */
const mergeSettings = (patch: Partial<Settings>) =>
  update(KEYS.settings, DEFAULT_SETTINGS, (value) =>
    withAsked(value, { ...value, ...patch }),
  );

const withAsked = (before: Settings, after: Settings): Settings => {
  const turnedOn: Asked = {
    ...(!hasAuto(before.actions) &&
      hasAuto(after.actions) && { auto: crypto.randomUUID() }),
    ...(!before.usePhotos &&
      after.usePhotos && { photos: crypto.randomUUID() }),
  };
  return {
    ...after,
    asked: Object.keys(turnedOn).length
      ? { ...before.asked, ...turnedOn }
      : before.asked,
  };
};

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

/**
 * A read-modify-write that survives the other context (panel vs Tinder tab
 * write the same keys; they share no lock). After writing, it reads back: if
 * the other side's write landed on top and dropped this change, the change is
 * applied again to the fresh value. Only for changes that are safe to repeat
 * (patches, merges), never appends.
 */
export async function settle<T>(
  key: string,
  read: () => Promise<T>,
  change: (value: T) => T,
  tries = 3,
): Promise<void> {
  for (let i = 0; i < tries; i++) {
    const value = await read();
    const next = change(value);
    if (next === value || same(next, value)) return; // nothing (left) to do
    await set(key, next);
    await new Promise((r) => setTimeout(r, 40 + Math.random() * 60));
    const after = await read();
    // Our write stands, or the change is already in what's there now.
    if (same(after, next) || same(change(after), after)) return;
  }
}

// One queue per JS context (panel, tinder tab), so a context never loses its
// own writes; `settle` covers the other context writing the same key.
let queue: Promise<unknown> = Promise.resolve();
/** Runs read-modify-writes one at a time. Callers must not nest serial(). */
export function serial<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}

type Providers = Settings["providers"];

/** What chrome.storage keeps: no keys, only whether one is saved. */
export const withoutKeys = (
  providers: Providers,
  keys: Record<string, string>,
): Providers =>
  Object.fromEntries(
    Object.entries(providers).map(([id, c]) => [
      id,
      c && { ...c, key: "", keySet: Boolean(keys[id]) },
    ]),
  );

/** Settings the Tinder tab can't write (see setSettings). */
const PANEL_ONLY = new Set([
  "providers",
  "aiOrder",
  "actions",
  "aiProvider",
  "ollamaUrl",
]);

/** A Tinder-tab settings change without the panel-only fields. */
export const contentPatch = (patch: Partial<Settings>): Partial<Settings> =>
  Object.fromEntries(Object.entries(patch).filter(([k]) => !PANEL_ONLY.has(k)));

/** The panel-only settings a patch sets; providers keep only their model. */
export const guardedOf = (settings: Partial<Settings>): Guarded => ({
  ...(settings.actions && { actions: settings.actions }),
  ...(settings.aiOrder && { aiOrder: settings.aiOrder }),
  ...(settings.aiProvider && { aiProvider: settings.aiProvider }),
  ...(settings.ollamaUrl !== undefined && { ollamaUrl: settings.ollamaUrl }),
  ...(settings.providers && {
    providers: Object.fromEntries(
      Object.entries(settings.providers).map(([id, c]) => [
        id,
        c && { key: "", model: c.model },
      ]),
    ),
  }),
});

/** Records a trusted patch's panel-only settings in the extension's store. */
const saveGuarded = async (patch: Partial<Settings>) => {
  const guarded = guardedOf(patch);
  if (!Object.keys(guarded).length) return;
  // Serial: overlapping saves (aiProvider + aiOrder) must not both read the
  // old copy and drop each other's change.
  await serial(async () => {
    const saved =
      (await getGuarded()) ??
      guardedOf(await getMerged(KEYS.settings, DEFAULT_SETTINGS));
    await setGuarded({ ...saved, ...guarded });
  });
};

/**
 * Trusted contexts take the panel-only settings from the extension's own
 * store, not chrome.storage (which the Tinder tab can write), and put a
 * tampered chrome.storage copy back so the tab's automation obeys them too.
 * Before that store exists (upgrade), chrome.storage's copy is adopted once.
 */
const withGuarded = async (stored: Settings): Promise<Settings> => {
  if (!isTrusted()) return stored;
  const saved = await getGuarded();
  if (!saved) {
    await setGuarded(guardedOf(stored));
    return stored;
  }
  if (same(guardedOf(stored), guardedOf({ ...stored, ...saved })))
    return stored;
  // Only the guarded parts come back; keySet and baseUrl stay as stored (a
  // provider the tab removed gets them from the secret store).
  const [keys, urls] = await Promise.all([getKeys(), getUrls()]);
  const providers = saved.providers && {
    providers: Object.fromEntries(
      Object.entries(saved.providers).map(([id, c]) => {
        const was = stored.providers[id as PresetId];
        const baseUrl = was?.baseUrl ?? urls?.[id];
        return [
          id,
          c && {
            ...c,
            key: "",
            keySet: was?.keySet ?? Boolean(keys[id]),
            ...(baseUrl && { baseUrl }),
          },
        ];
      }),
    ),
  };
  const healed = { ...saved, ...providers };
  await mergeSettings(healed);
  return withAsked(stored, { ...stored, ...healed });
};

const urlsOf = (providers: Providers): Record<string, string> =>
  Object.fromEntries(
    Object.entries(providers).flatMap(([id, c]) =>
      isPreset(id) && OWN_URL.has(id) && c?.baseUrl ? [[id, c.baseUrl]] : [],
    ),
  );

/**
 * Trusted contexts get the keys back, with server URLs from the secret store
 * (chrome.storage's can be written by the Tinder tab). A key still in
 * chrome.storage moves. A URL never does: one saved before this store existed
 * can't be told from a planted one, so the user saves it again in the panel.
 */
const withKeys = async (settings: Settings): Promise<Settings> => {
  if (!isTrusted()) return settings;
  const [stored, saved] = await Promise.all([getKeys(), getUrls()]);
  const urls = saved ?? {};
  const providers: Providers = Object.fromEntries(
    Object.entries(settings.providers).map(([id, c]) => {
      if (!c) return [id, c];
      const { baseUrl: _untrusted, ...rest } = c;
      return [id, urls[id] ? { ...rest, baseUrl: urls[id] } : rest];
    }),
  );
  // A key still in chrome.storage (0.4 migration) fills an empty slot only:
  // chrome.storage can't replace or drop a key the secret store holds.
  const moved = Object.fromEntries(
    Object.entries(providers).flatMap(([id, c]) =>
      c?.key && !stored[id] ? [[id, c.key]] : [],
    ),
  );
  const keys = { ...moved, ...stored };
  if (Object.values(providers).some((c) => c?.key)) {
    await setKeys(keys);
    await merge(
      KEYS.settings,
      { providers: withoutKeys(providers, keys) },
      DEFAULT_SETTINGS,
    );
  }
  return {
    ...settings,
    providers: Object.fromEntries(
      Object.entries(providers).map(([id, c]) => [
        id,
        c && { ...c, key: keys[id] ?? "" },
      ]),
    ),
  };
};

const LEGACY_KEYS = new Set(["openaiKey", "openaiBaseUrl", "openaiModel"]);

/** Providers added in later versions join the end of a saved order; a pin
 * to a provider that no longer exists falls back to auto. */
/** Settings as the app reads them: valid AI order, and a value for every pick. */
export const normalizeSettings = (settings: Settings): Settings => {
  const ai = normalizeAi(settings);
  return {
    ...ai,
    // Settings saved before a pick existed get its default.
    prefs: { ...DEFAULT_PREFS, ...ai.prefs },
    tone: flavorOf(ai.tone),
  };
};

export function normalizeAi(settings: Settings): Settings {
  const order = [
    ...settings.aiOrder.filter((p) => DEFAULT_ORDER.includes(p)),
    ...DEFAULT_ORDER.filter((p) => !settings.aiOrder.includes(p)),
  ];
  const pinned =
    settings.aiProvider === "auto" ||
    DEFAULT_ORDER.includes(settings.aiProvider)
      ? settings.aiProvider
      : "auto";
  return { ...settings, aiOrder: order, aiProvider: pinned };
}
