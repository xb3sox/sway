import { resolveProvider, runHeuristic, runTask } from "@workspace/ai";
import { and, count, eq, gte, ne, sql } from "@workspace/db";
import { aiUsage, automationSettings } from "@workspace/db/schema";
import { db } from "@workspace/db/server";
import { HttpStatusCode } from "@workspace/shared/constants";
import { HttpException } from "@workspace/shared/utils";

import type { TaskInput, TaskName, TaskOutput } from "@workspace/ai";

type DbRunner = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

const usedTodayFor = async (userId: string, run: DbRunner) => {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [usageRow] = await run
    .select({ value: count() })
    .from(aiUsage)
    .where(
      and(
        eq(aiUsage.userId, userId),
        gte(aiUsage.createdAt, startOfDay),
        // The free heuristic engine is not metered — only model runs are.
        ne(aiUsage.engine, "heuristic"),
      ),
    );
  return usageRow?.value ?? 0;
};

const dailyLimitFor = async (userId: string, run: DbRunner) => {
  const [settings] = await run
    .select({ dailyLimit: automationSettings.dailyLimit })
    .from(automationSettings)
    .where(eq(automationSettings.userId, userId))
    .limit(1);
  return settings?.dailyLimit ?? 20;
};

/** Model-backed AI actions used today vs the user's configured daily limit. */
export const getUsageToday = async (userId: string) => {
  const [usedToday, dailyLimit] = await Promise.all([
    usedTodayFor(userId, db),
    dailyLimitFor(userId, db),
  ]);

  return { usedToday, dailyLimit, limitReached: usedToday >= dailyLimit };
};

/**
 * Reserve one metered AI slot atomically: parallel requests serialize on a
 * per-user advisory lock, so N concurrent calls cannot all pass the count
 * check before any usage row lands. Throws sway.dailyLimitReached (429) when
 * the user's daily limit is already exhausted. Returns the reserved row id —
 * the caller fills it in with the real result; a crash between reserve and
 * update costs one slot.
 */
export const reserveDailySlot = async (
  userId: string,
  task: TaskName,
): Promise<string> => {
  // Exactly-one-reservation holds under READ COMMITTED (Postgres default):
  // blocked transactions re-read the count with a fresh snapshot after the
  // holder commits. A stricter isolation level would need re-validation here.
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${userId})::bigint)`,
    );

    const [usedToday, dailyLimit] = await Promise.all([
      usedTodayFor(userId, tx),
      dailyLimitFor(userId, tx),
    ]);

    if (usedToday >= dailyLimit) {
      throw new HttpException(HttpStatusCode.TOO_MANY_REQUESTS, {
        code: "sway.dailyLimitReached",
        message: `Daily AI limit reached (${usedToday}/${dailyLimit}). It resets tomorrow.`,
      });
    }

    const [reserved] = await tx
      .insert(aiUsage)
      .values({
        userId,
        task,
        engine: "reserved",
        model: null,
        tokensIn: 0,
        tokensOut: 0,
        latencyMs: 0,
        ok: false,
      })
      .returning({ id: aiUsage.id });

    if (!reserved) {
      throw new HttpException(HttpStatusCode.INTERNAL_SERVER_ERROR, {
        code: "sway.aiUsageFailed",
      });
    }
    return reserved.id;
  });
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
  // No provider configured → the heuristic engine runs free and unmetered.
  // runHeuristic parses through the task's own zod schema and applies defaults.
  if (resolveProvider() === null) {
    const result = runHeuristic(task, input);

    // Await the usage write: fire-and-forget made the counter invisible to the
    // next call in the same request (refresh loops up to 5 tasks).
    await recordUsage(userId, task, {
      engine: result.engine,
      model: null,
      tokensIn: 0,
      tokensOut: 0,
      latencyMs: 0,
      ok: true,
    });

    return {
      data: result.data as TaskOutput<T>,
      engine: result.engine,
      model: null,
      notes: result.notes,
    };
  }

  const reservedId = await reserveDailySlot(userId, task);

  try {
    const result = await runTask(task, input);
    // Awaited so the daily limit sees this call before the next one in a loop.
    await db
      .update(aiUsage)
      .set({
        engine: result.engine,
        model: result.model,
        tokensIn: result.tokensIn,
        tokensOut: result.tokensOut,
        latencyMs: result.latencyMs,
        ok: result.ok,
      })
      .where(eq(aiUsage.id, reservedId));

    return {
      data: result.data,
      engine: result.engine,
      model: result.model,
      notes: result.notes,
    };
  } catch (error) {
    // Unexpected failure before any model ran (e.g. input validation inside
    // the AI package) — refund the reserved slot.
    await db
      .delete(aiUsage)
      .where(eq(aiUsage.id, reservedId))
      .catch(() => {
        // Refund must never mask the original error.
      });
    throw error;
  }
};

const recordUsage = <T extends TaskName>(
  userId: string,
  task: T,
  result: {
    engine: string;
    model: string | null;
    tokensIn: number;
    tokensOut: number;
    latencyMs: number;
    ok: boolean;
  },
) =>
  db
    .insert(aiUsage)
    .values({
      userId,
      task,
      engine: result.engine,
      model: result.model,
      tokensIn: result.tokensIn,
      tokensOut: result.tokensOut,
      latencyMs: result.latencyMs,
      ok: result.ok,
    })
    .catch(() => {
      // Usage tracking must never break the product response.
    });
