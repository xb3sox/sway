import { runTask } from "@workspace/ai";
import { aiUsage } from "@workspace/db/schema";
import { db } from "@workspace/db/server";

import type { TaskInput, TaskName, TaskOutput } from "@workspace/ai";

/**
 * Run an AI task and persist usage (engine, tokens, latency, success) for
 * cost analytics. AI failures never throw — callers receive the heuristic
 * fallback plus honest notes.
 */
export const runSwayTask = async <T extends TaskName>({
  task,
  userId,
  input,
}: {
  task: T;
  userId: string;
  input: TaskInput<T>;
}): Promise<{
  data: TaskOutput<T>;
  engine: string;
  model: string | null;
  notes: string[];
}> => {
  const result = await runTask(task, input);

  try {
    await db.insert(aiUsage).values({
      userId,
      task,
      engine: result.engine,
      model: result.model,
      tokensIn: result.tokensIn,
      tokensOut: result.tokensOut,
      latencyMs: result.latencyMs,
      ok: result.ok,
    });
  } catch {
    // Usage tracking must never break the product response.
  }

  return {
    data: result.data,
    engine: result.engine,
    model: result.model,
    notes: result.notes,
  };
};
