import { createOpenAI } from "@ai-sdk/openai";

import type { LanguageModel } from "ai";

export const Engine = {
  LOCAL: "local",
  CLOUD: "cloud",
  HEURISTIC: "heuristic",
} as const;

export type EngineType = (typeof Engine)[keyof typeof Engine];

/**
 * A resolved inference provider. SWAY is local-first: on-device/self-hosted
 * models (Ollama) win over cloud, and the deterministic heuristic engine is
 * always available as the final fallback.
 */
export interface Provider {
  engine: EngineType;
  model: string;
  languageModel: LanguageModel;
  /** Human-readable note shown to the user, e.g. privacy implications. */
  privacyNote: string;
}

/**
 * Resolve the highest-priority available provider. All inputs are optional
 * env vars read lazily (no import-time validation, so tests and heuristic-only
 * deployments never require a full env). Order: local (Ollama) → cloud
 * (OpenAI-compatible) → none (caller falls back to the heuristic engine).
 */
export const resolveProvider = (): Provider | null => {
  const ollamaBaseUrl = process.env.OLLAMA_BASE_URL;
  const ollamaModel = process.env.OLLAMA_MODEL ?? "qwen2.5:3b";
  const rawOpenaiKey = process.env.OPENAI_API_KEY;
  // Ignore placeholder starter-kit keys like "<your-openai-api-key>".
  const openaiKey =
    rawOpenaiKey && !rawOpenaiKey.includes("<your-") ? rawOpenaiKey : undefined;
  const openaiBaseUrl = process.env.OPENAI_BASE_URL;
  const cloudModel = process.env.AI_MODEL ?? "gpt-4.1-mini";

  if (ollamaBaseUrl) {
    const ollama = createOpenAI({
      baseURL: `${ollamaBaseUrl.replace(/\/$/, "")}/v1`,
      apiKey: "ollama",
    });

    return {
      engine: Engine.LOCAL,
      model: ollamaModel,
      languageModel: ollama.chat(ollamaModel),
      privacyNote: "Runs locally on your machine. Your data never leaves it.",
    };
  }

  if (openaiKey) {
    const openai = createOpenAI({
      apiKey: openaiKey,
      ...(openaiBaseUrl ? { baseURL: openaiBaseUrl } : {}),
    });

    return {
      engine: Engine.CLOUD,
      model: cloudModel,
      languageModel: openai.chat(cloudModel),
      privacyNote:
        "Conversation content is sent to the configured cloud provider to generate this response.",
    };
  }

  return null;
};
