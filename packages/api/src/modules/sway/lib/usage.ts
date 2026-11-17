import { runTask } from "@workspace/ai";
import { and, count, eq, gte } from "@workspace/db";
import { aiUsage, automationSettings } from "@workspace/db/schema";
import { db } from "@workspace/db/server";
import { HttpStatusCode } from "@workspace/shared/constants";
import { HttpException } from "@workspace/shared/utils";

import type { TaskInput, TaskName, TaskOutput } from "@workspace/ai";

/** AI actions used today vs the user's configured daily limit. */
export const getUsageToday = async (userId: string) => {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [usageRow] = await db
    .select({ value: count() })
    .from(aiUsage)
    .where(and(eq(aiUsage.userId, userId), gte(aiUsage.createdAt, startOfDay)));
  const usedToday = usageRow?.value ?? 0;

  const [settings] = await db
    .select({ dailyLimit: automationSettings.dailyLimit })
    .from(automationSettings)
    .where(eq(automationSettings.userId, userId))
    .limit(1);

  const dailyLimit = settings?.dailyLimit ?? 20;

  return { usedToday, dailyLimit, limitReached: usedToday >= dailyLimit };
};

/**
 * Run an AI task and persist usage (engine, tokens, latency, success) for
 * cost analytics. AI failures never throw — callers receive the heuristic
 * fallback plus honest notes. Model-backed tasks count against the user's
 * daily limit; the free heuristic engine does not.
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
  const { usedToday, dailyLimit } = await getUsageToday(userId);

  if (usedToday >= dailyLimit) {
    throw new HttpException(HttpStatusCode.TOO_MANY_REQUESTS, {
      code: "sway.dailyLimitReached",
      message: `Daily AI limit reached (${usedToday}/${dailyLimit}). It resets tomorrow.`,
    });
  }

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
