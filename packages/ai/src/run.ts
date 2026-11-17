import { generateObject } from "ai";

import { runHeuristic } from "./heuristics";
import { resolveProvider } from "./provider";
import { tasks } from "./tasks";

import type { EngineType } from "./provider";
import type { TaskName, TaskInput, TaskOutput } from "./tasks";

export interface TaskRunResult<T extends TaskName> {
  data: TaskOutput<T>;
  engine: EngineType;
  model: string | null;
  /** Honest notes surfaced to the user (privacy, fallbacks, limitations). */
  notes: string[];
  latencyMs: number;
  tokensIn: number;
  tokensOut: number;
  ok: boolean;
}

const promptFor = (task: TaskName, input: unknown): string => {
  const context = JSON.stringify(input, null, 2);

  switch (task) {
    case "analyze-profile":
    case "improve-bio":
      return `You are SWAY's profile coach for a dating-assistant app. Analyze or improve the user's own dating profile. Preserve the person's authentic voice — never invent facts about them, never produce pickup lines or a fake persona. Give specific, actionable guidance. Respond in the profile's language(s). Input:\n${context}`;
    case "reply-suggestions":
    case "opener":
      return `You are SWAY's conversation coach. Draft short reply suggestions in the user's own voice (tone "${(input as { voice?: { tone?: string } }).voice?.tone ?? "warm"}", formality "${(input as { voice?: { formality?: string } }).voice?.formality ?? "casual"}"). Match the language of the last message (English, Arabic, or mixed). Keep it human — never robotic, never generic pickup lines. Never claim to know what the other person feels. Input:\n${context}`;
    case "invitation":
      return `You are SWAY's date planner. Draft one natural, low-pressure date invitation grounded in the shared interests or conversation. Respond in the requested language. Input:\n${context}`;
    case "ask-out-signal":
      return `You are SWAY's date planner. Assess whether the user should invite their match out NOW, based only on conversation signals (reciprocity, questions, momentum). Never claim certainty about the other person's feelings — describe signals, not minds. Input:\n${context}`;
    case "compatibility":
      return `You are SWAY's discovery coach. Identify shared interests and explain compatibility based ONLY on what both profiles actually say. Do not invent attraction or compatibility. Input:\n${context}`;
    case "summarize-conversation":
      return `Summarize this dating-app conversation for the user's personal assistant memory: what was shared, what topics are open, and the current tone. Be concise and factual. Input:\n${context}`;
    case "next-best-action":
      return `You are SWAY's Next Best Action engine. Recommend the single most useful next step to move toward a real date. Answer: what to do, why (grounded in the actual conversation), and a short draft message when relevant. Match the conversation's language. Never claim certainty about the other person's feelings. Input:\n${context}`;
  }
};

/**
 * Run an AI task with the provider chain: local (Ollama) → cloud → heuristic.
 * Model output is validated against the task's Zod schema; any failure
 * (unreachable model, malformed output) degrades to the heuristic engine.
 */
export const runTask = async <T extends TaskName>(
  task: T,
  input: TaskInput<T>,
): Promise<TaskRunResult<T>> => {
  const parsedInput = tasks[task].input.parse(input);
  const provider = resolveProvider();
  const startedAt = Date.now();

  if (!provider) {
    const result = runHeuristic(task, parsedInput);

    return {
      data: result.data as TaskOutput<T>,
      engine: result.engine,
      model: null,
      notes: result.notes,
      latencyMs: Date.now() - startedAt,
      tokensIn: 0,
      tokensOut: 0,
      ok: true,
    };
  }

  try {
    const { object, usage } = await generateObject({
      model: provider.languageModel,
      schema: tasks[task].output,
      prompt: promptFor(task, parsedInput),
    });

    return {
      data: tasks[task].output.parse(object) as TaskOutput<T>,
      engine: provider.engine,
      model: provider.model,
      notes: [provider.privacyNote],
      latencyMs: Date.now() - startedAt,
      tokensIn: usage?.inputTokens ?? 0,
      tokensOut: usage?.outputTokens ?? 0,
      ok: true,
    };
  } catch (error) {
    const result = runHeuristic(task, parsedInput);

    return {
      data: result.data as TaskOutput<T>,
      engine: result.engine,
      model: null,
      notes: [
        `${provider.engine} model unavailable (${error instanceof Error ? error.message.slice(0, 140) : "unknown error"}) — used the rule-based assistant instead.`,
        ...result.notes,
      ],
      latencyMs: Date.now() - startedAt,
      tokensIn: 0,
      tokensOut: 0,
      ok: false,
    };
  }
};
