/**
 * AI provider catalog. Every hosted preset speaks the OpenAI chat API, so
 * one client covers them all. Model ids drift every few months: YOVLO never
 * hardcodes one, it picks from the provider's own /models list by family.
 */

export type PresetId =
  | "gemini"
  | "groq"
  | "openrouter"
  | "cerebras"
  | "mistral"
  | "github"
  | "openai"
  | "anthropic"
  | "xai"
  | "deepseek"
  | "lmstudio"
  | "custom";

/** cloud = YOVLO Cloud (paid plan, runs on YOVLO's API). */
export type Provider = "builtin" | "ollama" | "cloud" | PresetId;

export type Tier = "free" | "local" | "paid";

export interface Preset {
  name: string;
  tier: Tier;
  baseUrl: string;
  /** Where the user gets a key (none for local servers). */
  keyUrl?: string;
  /** Model list endpoint when it isn't `${baseUrl}/models`. */
  modelsUrl?: string;
  /** Preferred model families, best first. Newest id wins within a family. */
  prefer: RegExp[];
}

export const PRESETS: Record<PresetId, Preset> = {
  gemini: {
    name: "Google Gemini",
    tier: "free",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    keyUrl: "https://aistudio.google.com/apikey",
    prefer: [/gemini-[\d.]+-flash$/, /gemini-[\d.]+-flash/, /gemini/],
  },
  groq: {
    name: "Groq",
    tier: "free",
    baseUrl: "https://api.groq.com/openai/v1",
    keyUrl: "https://console.groq.com/keys",
    prefer: [/gpt-oss-120b/, /llama-[\d.]+-70b/, /qwen/, /llama/],
  },
  openrouter: {
    name: "OpenRouter",
    tier: "free",
    baseUrl: "https://openrouter.ai/api/v1",
    keyUrl: "https://openrouter.ai/settings/keys",
    prefer: [/(deepseek|qwen3|llama-[\d.]+-70b|gemma).*:free$/, /:free$/],
  },
  cerebras: {
    name: "Cerebras",
    tier: "free",
    baseUrl: "https://api.cerebras.ai/v1",
    keyUrl: "https://cloud.cerebras.ai/",
    prefer: [/gpt-oss-120b/, /llama-[\d.]+-70b/, /qwen/, /llama/],
  },
  mistral: {
    name: "Mistral",
    tier: "free",
    baseUrl: "https://api.mistral.ai/v1",
    keyUrl: "https://console.mistral.ai/api-keys",
    prefer: [/^mistral-medium-latest$/, /^mistral-small-latest$/, /mistral/],
  },
  github: {
    name: "GitHub Models",
    tier: "free",
    baseUrl: "https://models.github.ai/inference",
    modelsUrl: "https://models.github.ai/catalog/models",
    keyUrl: "https://github.com/settings/personal-access-tokens",
    prefer: [/gpt-[\d.]+-mini$/, /gpt-[\d.]+$/, /llama/],
  },
  openai: {
    name: "OpenAI",
    tier: "paid",
    baseUrl: "https://api.openai.com/v1",
    keyUrl: "https://platform.openai.com/api-keys",
    prefer: [/^gpt-[\d.]+-mini$/, /^gpt-[\d.]+$/],
  },
  anthropic: {
    name: "Claude (Anthropic)",
    tier: "paid",
    baseUrl: "https://api.anthropic.com/v1",
    keyUrl: "https://console.anthropic.com/settings/keys",
    prefer: [/sonnet/, /haiku/],
  },
  xai: {
    name: "Grok (xAI)",
    tier: "paid",
    baseUrl: "https://api.x.ai/v1",
    keyUrl: "https://console.x.ai/",
    prefer: [/grok-[\d.]+-(fast|mini)/, /grok/],
  },
  deepseek: {
    name: "DeepSeek",
    tier: "paid",
    baseUrl: "https://api.deepseek.com/v1",
    keyUrl: "https://platform.deepseek.com/api_keys",
    prefer: [/deepseek-chat/, /deepseek/],
  },
  lmstudio: {
    name: "LM Studio",
    tier: "local",
    baseUrl: "http://localhost:1234/v1",
    prefer: [/instruct/, /./],
  },
  custom: {
    name: "Custom (OpenAI-compatible)",
    tier: "paid",
    baseUrl: "",
    prefer: [/./],
  },
};

export const PRESET_IDS = Object.keys(PRESETS) as PresetId[];

export const isPreset = (p: string): p is PresetId => p in PRESETS;

/** A hosted or LM Studio provider the user added. */
export interface ProviderConfig {
  /** Filled only in trusted contexts: chrome.storage keeps "" (see secrets.ts). */
  key: string;
  /** A key is saved in the secret store (what the Tinder tab can know). */
  keySet?: boolean;
  /** Picked from the provider's list on first use; editable. */
  model: string;
  /** Custom and LM Studio only: where the server lives. */
  baseUrl?: string;
}

/** Order the auto chain tries: strongest the user set up first, free on-device next. */
export const DEFAULT_ORDER: Provider[] = [
  ...PRESET_IDS,
  "ollama",
  "builtin",
  "cloud",
];

/**
 * Where an AI server may live: https anywhere, plain http only on this
 * computer (Ollama, LM Studio). Keys and chats never travel unencrypted.
 */
export const isSafeAiUrl = (url: string) => {
  if (!URL.canParse(url)) return false;
  const { protocol } = new URL(url);
  return protocol === "https:" || (protocol === "http:" && isLocalUrl(url));
};

/** Where Ollama answers unless the user changed it. */
export const OLLAMA_URL = "http://localhost:11434";

/** On this computer: "is it running?" is the question when it doesn't answer. */
export const isLocalUrl = (url: string) =>
  URL.canParse(url) &&
  ["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname);

/** Only these take a server URL from the user; presets use their own. */
export const OWN_URL: ReadonlySet<PresetId> = new Set<PresetId>([
  "custom",
  "lmstudio",
]);

export const baseUrlOf = (id: PresetId, config?: ProviderConfig) =>
  ((OWN_URL.has(id) && config?.baseUrl) || PRESETS[id].baseUrl).replace(
    /\/+$/,
    "",
  );

/** Models that can't chat (embeddings, images, audio, moderation). */
const NOT_CHAT =
  /embed|whisper|tts|speech|transcri|audio|realtime|image|imagen|dall-e|vision-only|moderation|guard|aqa|rerank|veo|lyria/i;

/** Newest-looking id first: "gpt-5.1-mini" beats "gpt-5-mini". */
const newestFirst = (a: string, b: string) =>
  b.localeCompare(a, undefined, { numeric: true });

/** The best chat model in a provider's list, or "" when none fits. */
export const pickModel = (id: PresetId, names: string[]) => {
  const chat = names.filter((n) => !NOT_CHAT.test(n));
  for (const family of PRESETS[id].prefer) {
    const hit = chat.filter((n) => family.test(n)).sort(newestFirst)[0];
    if (hit) return hit;
  }
  return chat[0] ?? "";
};

/** Ids from an OpenAI-style `{ data: [{ id }] }` list or GitHub's bare array. */
export const modelIds = (body: unknown): string[] => {
  const list = Array.isArray(body)
    ? body
    : ((body as { data?: unknown[]; models?: unknown[] } | null)?.data ??
      (body as { models?: unknown[] } | null)?.models ??
      []);
  return list
    .map((m) =>
      typeof m === "string"
        ? m
        : ((m as { id?: string; name?: string }).id ??
          (m as { name?: string }).name ??
          ""),
    )
    .map((id) => id.replace(/^models\//, ""))
    .filter(Boolean);
};

/** Why a provider didn't answer — each has its own fix in the panel. */
export type AiErrorCode =
  | "key"
  | "origin"
  | "rate"
  | "model"
  | "permission"
  | "offline"
  | "ollama"
  | "internet"
  | "timeout"
  | "download"
  | "unavailable"
  | "plan"
  | "cloud"
  | "slow"
  | "paused"
  | "credit"
  | "empty"
  | "unusable"
  | "setup"
  | "unknown";

export interface AiFailure extends Error {
  code: AiErrorCode;
}

export const aiError = (code: AiErrorCode, detail: string = code): AiFailure =>
  Object.assign(new Error(detail), { code });

export const errorCode = (error: unknown): AiErrorCode => {
  if ((error as AiFailure | null)?.code) return (error as AiFailure).code;
  const name = (error as Error | null)?.name;
  if (name === "TimeoutError" || name === "AbortError") return "timeout";
  if (error instanceof TypeError) return "offline"; // fetch: refused / DNS / CORS
  return "unknown";
};

/** HTTP status → code. Ollama answers 403 when it refuses the extension's origin. */
export const statusCode = (status: number, ollama = false): AiErrorCode =>
  status === 401 || status === 403
    ? ollama
      ? "origin"
      : "key"
    : status === 429
      ? "rate"
      : status === 404 || status === 400
        ? "model"
        : status === 402
          ? "credit"
          : "unknown";

interface LegacySettings {
  openaiKey?: string;
  openaiBaseUrl?: string;
  openaiModel?: string;
  aiProvider?: string;
}

/**
 * Settings from 0.4 kept one OpenAI-compatible key: move it to its own
 * provider slot (matched by base URL), so switching providers never loses it.
 */
export const migrateLegacyKey = (
  raw: LegacySettings,
  providers: Partial<Record<PresetId, ProviderConfig>>,
): {
  providers: Partial<Record<PresetId, ProviderConfig>>;
  aiProvider?: Provider;
} | null => {
  if (!raw.openaiKey) return null;
  const base = (raw.openaiBaseUrl ?? "").replace(/\/+$/, "");
  const id =
    PRESET_IDS.find((p) => p !== "custom" && PRESETS[p].baseUrl === base) ??
    "custom";
  if (providers[id]) return null;
  return {
    providers: {
      ...providers,
      [id]: {
        key: raw.openaiKey,
        model: raw.openaiModel ?? "",
        ...(id === "custom" ? { baseUrl: base } : {}),
      },
    },
    ...(raw.aiProvider === "openai" ? { aiProvider: id } : {}),
  };
};
