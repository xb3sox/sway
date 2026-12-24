import { api } from "~/lib/api";
import { authClient } from "~/lib/auth";
import { Message, sendMessage } from "~/lib/messaging";

import {
  OLLAMA_URL,
  PRESETS,
  aiError,
  baseUrlOf,
  isLocalUrl,
  isSafeAiUrl,
  errorCode,
  isPreset,
  modelIds,
  pickModel,
  statusCode,
} from "./providers";
import { storage } from "./storage";

import type { AiErrorCode, PresetId, Provider } from "./providers";
import type { Settings } from "./storage";

/**
 * The AI chain. "auto" tries the user's order, skipping providers that
 * aren't set up; a pin tries only that one. No canned fallback: when
 * nothing answers, chat() returns "" and callers say so. A fake draft
 * must never be stored or auto-sent.
 *
 * Where each provider runs:
 * - built-in (window.LanguageModel) exists only in windows (the side
 *   panel and the tinder content script), never in the service worker.
 * - network providers run in extension pages directly; content scripts
 *   proxy them through the background (tinder's CSP blocks the fetch,
 *   the background holds the host permissions).
 */

export interface ChatOptions {
  system: string;
  prompt: string;
  temperature?: number;
  /** Ask for a JSON object (Ollama enforces it; others follow the prompt). */
  json?: boolean;
  /** An Arabic draft: the browser's small built-in model goes last. */
  arabic?: boolean;
  /** Drafted on YOVLO's own, not on the user's tap: waits out a Cloud outage. */
  auto?: boolean;
  /** The very draft the user tapped for: only this may use a free Cloud draft. */
  free?: boolean;
}

/** Network AI call proxied through the background (see `Message.AI_CHAT`). */
export interface AiChatRequest extends ChatOptions {
  provider: Exclude<Provider, "builtin">;
}

/** Background proxy limits: chat() trims to fit (oldest context goes first). */
export const MAX_SYSTEM = 8_000;
export const MAX_PROMPT = 24_000;
/** Per-provider wait; covers a cold Ollama model load (~1 min on CPU). */
const AI_TIMEOUT = 120_000;
const TEST_TIMEOUT = 45_000;
/** The server gives up after 30 s and says so; this only covers the way back. */
const CLOUD_TIMEOUT = 35_000;

const isExtensionPage = () => location.protocol === "chrome-extension:";

/** Automatic drafts leave Cloud alone this long after it fails, doubling. */
const FIRST_PAUSE = 60_000;
const MAX_PAUSE = 15 * 60_000;

const pauseCloud = async () => {
  const last = await storage.getCloudPause();
  // A call that was already out when the pause began doesn't lengthen it.
  if (last && Date.now() < last.until) return;
  const wait = last ? Math.min(last.wait * 2, MAX_PAUSE) : FIRST_PAUSE;
  await storage.setCloudPause({ wait, until: Date.now() + wait });
};

/** YOVLO Cloud needs both a plan that includes it and the user's opt-in. */
export const cloudAllowed = (
  eligible: boolean,
  consent: string | null,
): boolean => eligible && consent !== null;

/** The stored answer to `cloudAllowed` (the panel mirrors eligibility). */
export const loadCloudAllowed = async (): Promise<boolean> => {
  const [eligible, consent] = await Promise.all([
    storage.getCloudAi(),
    storage.getCloudConsent(),
  ]);
  return cloudAllowed(eligible, consent);
};

/** Free drafts count without a plan only: with one, its own opt-in decides. */
export const loadFreeAllowed = async (): Promise<boolean> => {
  if (await storage.getCloudAi()) return false;
  const left = await storage.getFreeDrafts();
  return !!left && (await loadConsent(true)) !== null;
};

/** Who turned Cloud on: for everything, or else for their free drafts. */
const loadConsent = async (free = false): Promise<string | null> =>
  (await storage.getCloudConsent()) ??
  (free ? await storage.getFreeConsent() : null);

/** The stored opt-in belongs to the account signed in right now. */
const hasCloudConsent = async (free?: boolean): Promise<boolean> => {
  if ((await loadConsent(free)) === null) return false;
  const session = await authClient.getSession().catch(() => null);
  // Read again after the lookup: a switch-off during it still wins.
  const consent = await loadConsent(free);
  return consent !== null && session?.user.id === consent;
};

/**
 * A provider the auto chain may try: hosted ones need a key (local ones a
 * URL); `cloudAi` is `cloudAllowed`.
 */
export const isSetUp = (
  p: Provider,
  settings: Settings,
  cloudAi: boolean,
): boolean => {
  if (p === "builtin" || p === "ollama") return true;
  if (p === "cloud") return cloudAi;
  const config = settings.providers[p];
  if (!config) return false;
  const hasKey = Boolean(config.key || config.keySet);
  if (p === "custom") return Boolean(config.baseUrl && hasKey);
  return PRESETS[p].tier === "local" || hasKey;
};

/** Auto always tries Ollama; it is the user's own once it answered or was picked. */
export const isOllamaSetUp = (settings: Settings): boolean =>
  settings.aiProvider === "ollama" ||
  Boolean(settings.ollamaModel) ||
  settings.ollamaUrl !== OLLAMA_URL;

/**
 * What chat() will try, in order. Cloud needs `cloudAllowed` even when
 * pinned; a Cloud pin without it falls back to Auto (minus Cloud), so it
 * never leaves the user with no drafts.
 */
export const chainOf = (settings: Settings, cloudAi: boolean): Provider[] =>
  settings.aiProvider === "auto" ||
  (settings.aiProvider === "cloud" && !cloudAi)
    ? settings.aiOrder.filter((p) => isSetUp(p, settings, cloudAi))
    : [settings.aiProvider];

// "It isn't there": weaker than any cause from an AI that is set up.
const ABSENT = new Set<AiErrorCode>(["unavailable", "setup"]);
// Set up, but no answer: weaker than a cause with its own fix.
const SILENT = new Set<AiErrorCode>(["offline", "ollama", "empty"]);
const rank = (code: AiErrorCode) =>
  code === "unknown"
    ? 0
    : ABSENT.has(code)
      ? 1
      : SILENT.has(code)
        ? 2
        : code === "internet"
          ? 3
          : code === "cloud"
            ? 4
            : 5;

/** Ollama is named: under a draft, "it isn't running" doesn't say what. */
const ollamaCode = (cause: AiErrorCode, settings: Settings): AiErrorCode => {
  if (cause === "unknown") return "ollama";
  if (cause !== "offline") return cause;
  // Never set up: "is it running?" is not the question.
  return isOllamaSetUp(settings) ? "ollama" : "setup";
};

export type DraftErrorKey = `ai.err.${AiErrorCode}` | "ai.none";

/** The message for a failed draft: the specific cause when it has one. */
export const draftErrorKey = (code?: AiErrorCode): DraftErrorKey =>
  code && code !== "unknown" ? `ai.err.${code}` : "ai.none";

/** Causes that only say no AI is there: what to do next says more. */
const NOT_THERE = new Set<DraftErrorKey>([
  "ai.none",
  "ai.err.offline",
  "ai.err.unavailable",
  "ai.err.download",
  "ai.err.setup",
  "ai.err.plan",
]);
export const isNotThere = (key: DraftErrorKey) => NOT_THERE.has(key);

/** chat()'s text, or "" with why nothing answered (for screens to explain). */
export interface ChatResult {
  text: string;
  error?: AiErrorCode;
  /** It asked YOVLO Cloud for a free draft, whatever came back. */
  isFree?: boolean;
}

export const chat = async (input: ChatOptions): Promise<string> =>
  (await chatResult(input)).text;

export const chatResult = async (input: ChatOptions): Promise<ChatResult> => {
  const options = {
    ...input,
    system: input.system.slice(0, MAX_SYSTEM),
    prompt: input.prompt.slice(-MAX_PROMPT),
  };
  const [settings, cloudAi, isFree] = await Promise.all([
    storage.getSettings(),
    loadCloudAllowed(),
    options.free ? loadFreeAllowed() : false,
  ]);

  const chain = chainOf(settings, cloudAi || isFree);
  const order = options.arabic
    ? [
        ...chain.filter((p) => p !== "builtin"),
        ...chain.filter((p) => p === "builtin"),
      ]
    : chain;
  const request = { ...options, arabic: undefined, auto: undefined };
  let failure: AiErrorCode | undefined;
  // The most fixable cause wins; on a tie, the provider the user put first.
  const note = (code: AiErrorCode) => {
    if (!failure || rank(code) > rank(failure)) failure = code;
  };

  // The user's tap ends the pause; YOVLO's own drafting waits it out.
  let paused = false;
  if (order.includes("cloud")) {
    if (options.auto) {
      const pause = await storage.getCloudPause();
      paused = pause !== null && Date.now() < pause.until;
    } else await storage.setCloudPause(null);
  }
  if (paused) failure = "cloud";

  for (const provider of order) {
    if (paused && provider === "cloud") continue;
    try {
      const text = await callProvider(provider, request, settings);
      if (provider === "cloud") await storage.setCloudPause(null);
      if (text.trim()) {
        void storage.setAiOk(true);
        // The server decides: a plan that has just ended leaves the free ones.
        const tookFree =
          provider === "cloud" &&
          options.free === true &&
          !(await storage.getCloudAi());
        return { text: text.trim(), ...(tookFree && { isFree: true }) };
      }
      note("empty");
      console.warn(`[yovlo] ${provider} answered empty`);
    } catch (error) {
      const cause = errorCode(error);
      const code = provider === "ollama" ? ollamaCode(cause, settings) : cause;
      if (provider === "cloud" && (code === "cloud" || code === "slow"))
        await pauseCloud();
      note(code);
      console.warn(`[yovlo] ${provider} unavailable:`, code, error);
    }
  }

  // Autopilot and notes can't use free drafts: a tap on Write still can.
  if (options.free || !(await loadFreeAllowed())) void storage.setAiOk(false);
  const askedFree = isFree && order.includes("cloud");
  return { text: "", error: failure, ...(askedFree && { isFree: true }) };
};

const callProvider = (
  provider: Provider,
  options: ChatOptions,
  settings: Settings,
  timeout = AI_TIMEOUT,
): Promise<string> =>
  provider === "builtin"
    ? runBuiltin(options, timeout)
    : isExtensionPage()
      ? runNetwork(provider, options, settings, timeout)
      : sendMessage(Message.AI_CHAT, { provider, ...options });

export type TestResult =
  | { ok: true; ms: number; model?: string }
  | { ok: false; code: AiErrorCode };

/** One provider, on its own: does it answer, how fast, or why not. Panel only. */
export const testProvider = async (provider: Provider): Promise<TestResult> => {
  const started = Date.now();
  try {
    const settings = await storage.getSettings();
    const text = await callProvider(
      provider,
      {
        system: "Reply with the single word OK.",
        prompt: "ping",
        temperature: 0,
      },
      settings,
      TEST_TIMEOUT,
    );
    if (provider === "cloud") await storage.setCloudPause(null);
    if (!text.trim()) return { ok: false, code: "empty" };
    const after = await storage.getSettings();
    return {
      ok: true,
      ms: Date.now() - started,
      model:
        provider === "ollama"
          ? after.ollamaModel
          : isPreset(provider)
            ? after.providers[provider]?.model
            : undefined,
    };
  } catch (error) {
    return { ok: false, code: errorCode(error) };
  }
};

interface LanguageModelApi {
  availability: () => Promise<string>;
  create: (options: {
    initialPrompts?: Array<{ role: "system"; content: string }>;
    monitor?: (m: EventTarget) => void;
  }) => Promise<{
    prompt: (text: string) => Promise<string>;
    destroy: () => void;
  }>;
}

const languageModel = () =>
  (globalThis as { LanguageModel?: LanguageModelApi }).LanguageModel;

export type BuiltinStatus =
  | "available"
  | "downloadable"
  | "downloading"
  | "unavailable";

/** Chrome/Edge on-device model: ready, needs a one-time download, or absent. */
export const builtinStatus = async (): Promise<BuiltinStatus> => {
  const lm = languageModel();
  if (!lm) return "unavailable";
  try {
    const status = await lm.availability();
    return status === "available" ||
      status === "downloadable" ||
      status === "downloading"
      ? status
      : "unavailable";
  } catch {
    return "unavailable";
  }
};

/** Starts the one-time model download (needs the user's click). */
export const downloadBuiltin = async () => {
  const session = await languageModel()?.create({});
  session?.destroy();
};

/** One fresh session per call: a shared session would leak context between threads. */
async function runBuiltin(
  options: ChatOptions,
  timeout: number,
): Promise<string> {
  const status = await builtinStatus();
  // Not downloaded yet: background loops never start a download on their own.
  if (status === "unavailable") throw aiError("unavailable");
  if (status !== "available") throw aiError("download");

  const session = await languageModel()!.create({
    initialPrompts: [{ role: "system", content: options.system }],
  });
  try {
    // On-device prompt has no timeout of its own and can hang.
    return await Promise.race([
      session.prompt(options.prompt),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(aiError("timeout")), timeout),
      ),
    ]);
  } finally {
    session.destroy();
  }
}

/** Ollama / hosted / YOVLO Cloud call. Runs in the background or an extension page. */
export async function runNetwork(
  provider: Exclude<Provider, "builtin">,
  options: ChatOptions,
  settings: Settings,
  timeout = AI_TIMEOUT,
): Promise<string> {
  const messages = [
    { role: "system", content: options.system },
    { role: "user", content: options.prompt },
  ];
  const temperature = options.temperature ?? 0.8;

  if (provider === "cloud") {
    // Opt-in only, and only for the account that gave it: checked right
    // before sending, so switching off (or another account) stops Cloud at once.
    if (!(await hasCloudConsent(options.free))) throw aiError("setup");
    const { system, prompt, free, json } = options;
    const signal = AbortSignal.timeout(CLOUD_TIMEOUT);
    const response = await api.yovlo.draft
      .$post(
        { json: { system, prompt, temperature, free, json } },
        { init: { signal } },
      )
      .catch(() => null);
    if (!response) throw aiError(signal.aborted ? "slow" : "internet");
    // Busy: YOVLO Cloud's per-user cap, not the plan.
    if (response.status === 429) {
      const why = await response.text().catch(() => "");
      // Free drafts only: too many tries without an answer.
      throw aiError(why.includes("ai.err.paused") ? "paused" : "rate");
    }
    if (response.status === 401 || response.status === 403) {
      // Signed out or the plan ended: stop trying Cloud until the panel
      // sees the plan again (Account card re-checks on open).
      await storage.setCloudAi(false);
      // Used up elsewhere, too.
      if (free && response.status === 403 && (await storage.getFreeDrafts()))
        await storage.setFreeDrafts(0);
      throw aiError("plan");
    }
    if (response.status === 504) throw aiError("slow");
    // Our server or its AI provider failed: not the plan, not the user's key.
    if (response.status >= 500) throw aiError("cloud");
    if (!response.ok) throw aiError("offline");
    const answer: { text: string; freeDrafts?: number } = await response.json();
    if (answer.freeDrafts !== undefined) {
      // It took a free draft, so there is no plan (any more).
      await storage.setCloudAi(false);
      await storage.setFreeDrafts(answer.freeDrafts);
    }
    return answer.text;
  }

  if (provider === "ollama") {
    const model = await ollamaModel(settings);
    const data = await postJson<{ message?: { content?: string } }>(
      `${settings.ollamaUrl}/api/chat`,
      {},
      {
        model,
        messages,
        stream: false,
        // The model stays loaded between drafts (a cold load takes ~1 min).
        keep_alive: "30m",
        options: { temperature },
        ...(options.json ? { format: "json" } : {}),
      },
      timeout,
      true,
    );
    return data.message?.content ?? "";
  }

  const config = settings.providers[provider];
  if (!config) throw aiError("setup");
  const base = baseUrlOf(provider, config);
  if (!base) throw aiError("setup");
  const model = config.model || (await pickAndSaveModel(provider, settings));
  const data = await postJson<{
    choices?: Array<{ message?: { content?: string } }>;
  }>(
    `${base}/chat/completions`,
    authHeaders(provider, config.key),
    { model, messages, temperature },
    timeout,
  );
  return data.choices?.[0]?.message?.content ?? "";
}

export const authHeaders = (
  provider: PresetId,
  key: string,
): Record<string, string> =>
  !key
    ? {}
    : provider === "anthropic"
      ? {
          Authorization: `Bearer ${key}`,
          "x-api-key": key,
          "anthropic-version": "2023-06-01",
        }
      : { Authorization: `Bearer ${key}` };

/** Chat models a provider offers, best first is up to the caller. */
export const listModels = async (
  provider: "ollama" | PresetId,
  settings: Settings,
): Promise<string[]> => {
  if (provider === "ollama") {
    const body = await getJson(`${settings.ollamaUrl}/api/tags`, {}, true);
    return modelIds(body).filter((n) => !/embed/i.test(n));
  }
  const config = settings.providers[provider];
  const base = baseUrlOf(provider, config);
  if (!base) throw aiError("setup");
  const body = await getJson(
    PRESETS[provider].modelsUrl ?? `${base}/models`,
    authHeaders(provider, config?.key ?? ""),
  );
  return modelIds(body);
};

/** First use of a provider: pick its best chat model and remember it. */
async function pickAndSaveModel(
  provider: PresetId,
  settings: Settings,
): Promise<string> {
  const model = pickModel(provider, await listModels(provider, settings));
  if (!model) throw aiError("model");
  const fresh = await storage.getSettings();
  const config = fresh.providers[provider];
  if (config)
    await storage.setSettings({
      providers: { ...fresh.providers, [provider]: { ...config, model } },
    });
  return model;
}

/** The chosen Ollama model if set; otherwise the best installed one, saved. */
async function ollamaModel(settings: Settings): Promise<string> {
  if (settings.ollamaModel) return settings.ollamaModel;
  const names = await listModels("ollama", settings);
  const pick = names.find((n) => /instruct/i.test(n)) ?? names[0];
  if (!pick) throw aiError("model", "ollama: no chat model installed");
  await storage.setSettings({ ollamaModel: pick });
  return pick;
}

/** Website access the user granted (hosted providers are optional permissions). */
export const originOf = (url: string) => `${new URL(url).origin}/*`;

const hasAccess = async (url: string) => {
  try {
    return await chrome.permissions.contains({ origins: [originOf(url)] });
  } catch {
    return true; // no permissions API here: let the fetch decide
  }
};

async function request(
  url: string,
  init: RequestInit,
  timeout: number,
  ollama: boolean,
) {
  // Keys and chats never go over plain http to another computer.
  if (!isSafeAiUrl(url)) throw aiError("setup");
  if (!(await hasAccess(url))) throw aiError("permission");
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(timeout),
    });
  } catch (error) {
    const code = errorCode(error);
    throw aiError(code === "offline" && !isLocalUrl(url) ? "internet" : code);
  }
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    // Hosts name a missing model in a 400/404 body; a bad key is 401/403.
    throw aiError(
      statusCode(response.status, ollama),
      `${new URL(url).host} ${response.status} ${detail.slice(0, 200)}`,
    );
  }
  const body: unknown = await response.json();
  return body;
}

const getJson = (
  url: string,
  headers: Record<string, string>,
  ollama = false,
) => request(url, { headers }, 15_000, ollama);

async function postJson<T>(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  timeout = AI_TIMEOUT,
  ollama = false,
): Promise<T> {
  return (await request(
    url,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    },
    timeout,
    ollama,
  )) as T;
}

export { postJson };
