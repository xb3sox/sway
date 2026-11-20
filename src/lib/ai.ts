import { storage } from "./storage";

/**
 * AI chain: Edge/Chrome built-in → Ollama → OpenAI-compatible →
 * deterministic templates. The user picks "auto" (first available) or pins
 * a provider in settings. Keys/URLs live in chrome.storage — never bundled.
 */

export interface ChatOptions {
  system: string;
  prompt: string;
  temperature?: number;
}

export interface Suggestion {
  text: string;
  language: string;
}

export const chat = async (options: ChatOptions): Promise<string> => {
  const settings = await storage.getSettings();
  const order =
    settings.aiProvider === "auto"
      ? (["builtin", "ollama", "openai", "deterministic"] as const)
      : [settings.aiProvider, "deterministic"] as const;

  for (const provider of order) {
    try {
      return await run(provider, options, settings);
    } catch (error) {
      console.warn(`[sway] ${provider} unavailable`, error);
    }
  }

  return "";
};

/** Turns a chat result into clean suggestion lines (one per line). */
export const toSuggestions = async (
  options: ChatOptions,
  count = 3,
): Promise<Suggestion[]> => {
  const raw = await chat(options);

  if (!raw) {
    return [];
  }

  return raw
    .split("\n")
    .map((line) => line.replace(/^\s*[-*\d.)\]]+\s*/, "").trim())
    .filter((line) => line.length > 2)
    .slice(0, count)
    .map((text) => ({
      text,
      language: /[\u0600-\u06FF]/.test(text) ? "ar" : "en",
    }));
};

type Provider = "builtin" | "ollama" | "openai" | "deterministic";

interface BuiltinSession {
  prompt: (text: string) => Promise<string>;
  destroy?: () => void;
}

let builtinSession: BuiltinSession | null = null;

/** Chrome/Edge Prompt API (window.LanguageModel, Chrome 138+). */
async function getBuiltinSession(): Promise<BuiltinSession> {
  if (builtinSession) {
    return builtinSession;
  }

  const lm = (globalThis as Record<string, unknown>).LanguageModel as
    | {
        availability: () => Promise<string>;
        create: (options?: Record<string, unknown>) => Promise<BuiltinSession>;
      }
    | undefined;

  if (!lm || (await lm.availability?.()) === "unavailable") {
    throw new Error("built-in AI unavailable");
  }

  builtinSession = await lm.create({
    initialPrompts: [],
  });

  return builtinSession;
}

async function run(
  provider: Provider,
  options: ChatOptions,
  settings: Awaited<ReturnType<typeof storage.getSettings>>,
): Promise<string> {
  const messages = [
    { role: "system", content: options.system },
    { role: "user", content: options.prompt },
  ];

  switch (provider) {
    case "builtin": {
      const session = await getBuiltinSession();
      return session.prompt(`${options.system}\n\n${options.prompt}`);
    }

    case "ollama": {
      const response = await fetch(
        `${settings.ollamaUrl}/api/chat`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: settings.ollamaModel,
            messages,
            stream: false,
            options: { temperature: options.temperature ?? 0.8 },
          }),
        },
      );

      if (!response.ok) {
        throw new Error(`ollama ${response.status}`);
      }

      const data = (await response.json()) as {
        message?: { content?: string };
      };
      return data.message?.content ?? "";
    }

    case "openai": {
      if (!settings.openaiKey) {
        throw new Error("no openai key");
      }

      const response = await fetch(
        `${settings.openaiBaseUrl}/chat/completions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${settings.openaiKey}`,
          },
          body: JSON.stringify({
            model: settings.openaiModel,
            messages,
            temperature: options.temperature ?? 0.8,
          }),
        },
      );

      if (!response.ok) {
        throw new Error(`openai ${response.status}`);
      }

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      return data.choices?.[0]?.message?.content ?? "";
    }

    case "deterministic":
      return deterministic(options.prompt);
  }
}

/** Offline fallback: fixed, honest openers that never mention the AI. */
function deterministic(_prompt: string): string {
  return [
    "Hey! Quick question — what's the best thing that happened to you this week?",
    "Okay, important debate: coffee first thing in the morning or not until noon?",
    "If you had a free Saturday tomorrow, morning hike or late breakfast?",
  ].join("\n");
}

import type { MatchInsight } from "./storage";const asObject = <T>(raw: string): T | null => {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  const json = start >= 0 && end > start ? raw.slice(start, end + 1) : raw;

  try {
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
};

/** AI profile of a match: who they are, interests, vibe, date ideas. */
export const generateInsight = async (input: {
  name: string;
  bio: string;
  messages: Array<{ role: string; content: string }>;
}): Promise<MatchInsight | null> => {
  const system = await voiceSystem(
    "Return ONLY a JSON object with keys: summary (2 sentences about who they are), interests (array of concrete interests they mentioned), vibe (2-4 words describing their energy), dateIdeas (2-3 concrete date ideas fitting their interests), redFlags (array — anything suspicious: scam patterns, inconsistency, pushiness; empty array if none). Never invent facts that are not in the bio or messages.",
  );

  const prompt = [
    `Their name: ${input.name}`,
    `Their bio: ${input.bio || "(none visible)"}`,
    "The conversation so far:",
    ...input.messages.map((m) => `${m.role === "me" ? "User" : "Them"}: ${m.content}`),
  ].join("\n");

  const raw = await chat({ system, prompt, temperature: 0.4 });
  const parsed = asObject<MatchInsight>(raw);

  if (!parsed?.summary) {
    return null;
  }

  return {
    summary: parsed.summary ?? "",
    interests: Array.isArray(parsed.interests) ? parsed.interests.slice(0, 8) : [],
    vibe: parsed.vibe ?? "",
    dateIdeas: Array.isArray(parsed.dateIdeas) ? parsed.dateIdeas.slice(0, 3) : [],
    redFlags: Array.isArray(parsed.redFlags) ? parsed.redFlags.slice(0, 5) : [],
    at: Date.now(),
  };
};

/** A reply draft in the user's voice, given the thread. */
export const draftReply = async (input: {
  name: string;
  messages: Array<{ role: string; content: string }>;
}): Promise<string> => {
  const system = await voiceSystem(
    "Draft ONE short reply (1-2 sentences) the user would naturally send next. Move the conversation toward meeting in real life when the moment is right. Output only the reply text — no quotes, no explanation.",
  );

  const prompt = [
    `Their name: ${input.name}`,
    "The conversation so far (oldest first):",
    ...input.messages
      .slice(-12)
      .map((m) => `${m.role === "me" ? "User" : `${input.name}`}: ${m.content}`),
    "Draft the user's next message.",
  ].join("\n");

  const raw = await chat({ system, prompt, temperature: 0.9 });

  return raw.trim().split("\n")[0]?.trim() ?? "";
};

/** Revival opener for a thread that went quiet. */
export const revivalOpener = async (input: {
  name: string;
  lastMessages: Array<{ role: string; content: string }>;
}): Promise<string> => {
  const system = await voiceSystem(
    "Draft ONE short, warm opener to revive a conversation that went quiet. Reference something from the earlier chat if possible. Light, no guilt-tripping. Output only the text.",
  );

  const prompt = [
    `Their name: ${input.name}`,
    "How it ended:",
    ...input.lastMessages
      .slice(-6)
      .map((m) => `${m.role === "me" ? "User" : `${input.name}`}: ${m.content}`),
    "Draft the user's revival message.",
  ].join("\n");

  const raw = await chat({ system, prompt, temperature: 0.9 });

  return raw.trim().split("\n")[0]?.trim() ?? "";
};

/** Shared voice/boundary preamble built from the user's settings. */
export const voiceSystem = async (extra: string): Promise<string> => {
  const settings = await storage.getSettings();
  const voice = settings.voice;

  const voiceLine = `Write like the user: ${voice.tone} tone, ${voice.formality} formality, ${voice.humor} humor, ${voice.emoji} emoji.`;
  const boundaryLine =
    settings.boundaries.length > 0
      ? `Hard boundaries that must be respected: ${settings.boundaries.join("; ")}.`
      : "";
  const languageLine =
    settings.locale === "ar"
      ? "Write in Arabic (natural, not formal)."
      : "Match the language of the conversation (English or Arabic).";

  return [
    "You are SWAY, a dating companion helping the user in a real conversation.",
    "Never be manipulative, never claim to know what the other person feels.",
    voiceLine,
    languageLine,
    boundaryLine,
    extra,
  ]
    .filter(Boolean)
    .join("\n");
};
