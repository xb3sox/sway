import { storage } from "./storage";

import type { Conversation, Insight, Provider, Settings } from "./storage";

/**
 * AI chain: Edge/Chrome built-in → Ollama → OpenAI-compatible. The user
 * picks "auto" (first that answers) or pins one provider. No canned
 * fallback: when nothing answers, chat() returns "" and callers show that
 * — a fake draft must never be stored or auto-sent.
 *
 * Where each provider runs:
 * - built-in (window.LanguageModel) exists only in windows — the side
 *   panel and the tinder content script — never in the service worker.
 * - network providers run in extension pages directly; content scripts
 *   proxy them through the background (tinder's page CORS/CSP would block
 *   the fetch, the background has the host permissions).
 */

export interface ChatOptions {
  system: string;
  prompt: string;
  temperature?: number;
}

export const AI_CHAT = "sway:aiChat";

export interface AiChatRequest extends ChatOptions {
  type: typeof AI_CHAT;
  provider: Exclude<Provider, "builtin">;
}

const isExtensionPage = () => location.protocol === "chrome-extension:";

/** Background proxy limits — chat() trims to fit (oldest context goes first). */
export const MAX_SYSTEM = 8_000;
export const MAX_PROMPT = 24_000;

export const chat = async (input: ChatOptions): Promise<string> => {
  const options = {
    ...input,
    system: input.system.slice(0, MAX_SYSTEM),
    prompt: input.prompt.slice(-MAX_PROMPT),
  };
  const settings = await storage.getSettings();
  const order: Provider[] =
    settings.aiProvider === "auto"
      ? ["builtin", "ollama", "openai"]
      : [settings.aiProvider];

  for (const provider of order) {
    try {
      const text =
        provider === "builtin"
          ? await runBuiltin(options)
          : isExtensionPage()
            ? await runNetwork(provider, options, settings)
            : await proxy({ type: AI_CHAT, provider, ...options });

      if (text.trim()) {
        return text.trim();
      }
    } catch (error) {
      console.warn(`[sway] ${provider} unavailable`, error);
    }
  }

  return "";
};

interface LanguageModelApi {
  availability: () => Promise<string>;
  create: (options: {
    initialPrompts: Array<{ role: "system"; content: string }>;
    temperature?: number;
    topK?: number;
  }) => Promise<{ prompt: (text: string) => Promise<string>; destroy: () => void }>;
}

/** One fresh session per call — a shared session would leak context between threads. */
async function runBuiltin(options: ChatOptions): Promise<string> {
  const lm = (globalThis as { LanguageModel?: LanguageModelApi }).LanguageModel;

  if (!lm || (await lm.availability()) !== "available") {
    throw new Error("built-in AI unavailable");
  }

  const session = await lm.create({
    initialPrompts: [{ role: "system", content: options.system }],
  });

  try {
    return await session.prompt(options.prompt);
  } finally {
    session.destroy();
  }
}

async function proxy(request: AiChatRequest): Promise<string> {
  const response = (await chrome.runtime.sendMessage(request)) as
    | { text: string }
    | { error: string }
    | undefined;

  if (!response || "error" in response) {
    throw new Error(response?.error ?? "AI proxy rejected the request");
  }

  return response.text;
}

/** Ollama / OpenAI-compatible call. Runs in the background or an extension page. */
export async function runNetwork(
  provider: Exclude<Provider, "builtin">,
  options: ChatOptions,
  settings: Settings,
): Promise<string> {
  const messages = [
    { role: "system", content: options.system },
    { role: "user", content: options.prompt },
  ];
  const temperature = options.temperature ?? 0.8;

  if (provider === "ollama") {
    const data = await postJson<{ message?: { content?: string } }>(
      `${settings.ollamaUrl}/api/chat`,
      {},
      {
        model: settings.ollamaModel,
        messages,
        stream: false,
        options: { temperature },
      },
    );
    return data.message?.content ?? "";
  }

  if (!settings.openaiKey) {
    throw new Error("no openai key");
  }

  const data = await postJson<{
    choices?: Array<{ message?: { content?: string } }>;
  }>(
    `${settings.openaiBaseUrl}/chat/completions`,
    { Authorization: `Bearer ${settings.openaiKey}` },
    { model: settings.openaiModel, messages, temperature },
  );
  return data.choices?.[0]?.message?.content ?? "";
}

async function postJson<T>(
  url: string,
  headers: Record<string, string>,
  body: unknown,
): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  });

  if (!response.ok) {
    throw new Error(`${new URL(url).host} ${response.status}`);
  }

  return (await response.json()) as T;
}

/** Shared voice/boundary preamble built from the user's settings. */
export const voiceSystem = async (extra: string): Promise<string> => {
  const { voice, boundaries, locale } = await storage.getSettings();

  return [
    "You are SWAY, a dating companion helping the user in a real conversation.",
    "Never be manipulative, never claim to know what the other person feels.",
    `Write like the user: ${voice.tone} tone, ${voice.formality} formality, ${voice.humor} humor, ${voice.emoji} emoji.`,
    locale === "ar"
      ? "Write in Arabic (natural, not formal)."
      : "Match the language of the conversation (English or Arabic).",
    boundaries.length > 0
      ? `Hard boundaries that must be respected: ${boundaries.join("; ")}.`
      : "",
    extra,
  ]
    .filter(Boolean)
    .join("\n");
};

const transcript = (c: Conversation, last: number) =>
  c.messages
    .slice(-last)
    .map((m) => `${m.role === "me" ? "User" : c.name}: ${m.content}`)
    .join("\n");

/** First line, without the quotes or "User:" prefix models like to add. */
const cleanLine = (raw: string) =>
  (raw.trim().split("\n")[0] ?? "")
    .replace(/^(user|me)\s*:\s*/i, "")
    .replace(/^["“«]|["”»]$/g, "")
    .trim();

/**
 * The next message in the user's voice. New matches get an opener, quiet
 * threads a revival, everything else a reply.
 */
export const draftFor = async (c: Conversation): Promise<string> => {
  const task =
    c.messages.length === 0
      ? `Draft ONE short, specific opener to ${c.name}, a new match. No generic "hey".`
      : c.triage?.category === "stale"
        ? `Draft ONE short, warm message to revive a quiet chat with ${c.name}. Reference something from the earlier chat. No guilt-tripping.`
        : `Draft ONE short reply (1-2 sentences) to ${c.name}. Move toward meeting in real life when the moment is right.`;

  const raw = await chat({
    system: await voiceSystem(`${task} Output only the message text — no quotes, no explanation.`),
    prompt:
      c.messages.length === 0
        ? `Their name: ${c.name}`
        : `Conversation so far (oldest first):\n${transcript(c, 12)}\n\nDraft the user's next message.`,
    temperature: 0.9,
  });

  return cleanLine(raw);
};

const asObject = <T>(raw: string): T | null => {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");

  try {
    return JSON.parse(start >= 0 && end > start ? raw.slice(start, end + 1) : raw) as T;
  } catch {
    return null;
  }
};

const strings = (value: unknown, max: number): string[] =>
  Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string").slice(0, max)
    : [];

/** AI profile of a match from the conversation: who they are, interests, vibe, date ideas. */
export const generateInsight = async (c: Conversation): Promise<Insight | null> => {
  const raw = await chat({
    system: await voiceSystem(
      "Return ONLY a JSON object with keys: summary (2 sentences about who they are), interests (array of concrete interests they mentioned), vibe (2-4 words describing their energy), dateIdeas (2-3 concrete date ideas fitting their interests), redFlags (array — scam patterns, inconsistency, pushiness; empty if none). Never invent facts that are not in the messages.",
    ),
    prompt: `Their name: ${c.name}\nThe conversation so far:\n${transcript(c, 60)}`,
    temperature: 0.4,
  });
  const parsed = asObject<Record<string, unknown>>(raw);

  if (typeof parsed?.summary !== "string" || !parsed.summary) {
    return null;
  }

  return {
    summary: parsed.summary,
    interests: strings(parsed.interests, 8),
    vibe: typeof parsed.vibe === "string" ? parsed.vibe : "",
    dateIdeas: strings(parsed.dateIdeas, 3),
    redFlags: strings(parsed.redFlags, 5),
    at: Date.now(),
  };
};
