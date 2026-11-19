import { Hono } from "hono";
import { randomBytes, timingSafeEqual } from "node:crypto";
import * as z from "zod";

import { detectLanguage } from "@workspace/ai";
import { track } from "@workspace/analytics-web/server";
import { and, desc, eq, gt, inArray, or } from "@workspace/db";
import {
  automationPermissions,
  automationRules,
  automationSettings,
  aiRecommendations,
  datePlans,
  matchMemories,
  matches,
  messages as messagesTable,
  conversations,
  telegramLinks,
  userBoundaries,
  userPreferences,
  userVoiceProfiles,
  datingProfiles,
  feedback,
  actionLogs,
  aiUsage,
} from "@workspace/db/schema";
import { db } from "@workspace/db/server";
import { HttpStatusCode } from "@workspace/shared/constants";
import { HttpException } from "@workspace/shared/utils";

import { enforceAuth, validate } from "../../middleware";
import {
  automationPermissionUpdateSchema,
  automationRuleCreateSchema,
  automationRuleUpdateSchema,
  automationUpdateSchema,
  boundaryCreateSchema,
  datePlanCreateSchema,
  datePlanUpdateSchema,
  feedbackCreateSchema,
  matchImportSchema,
  matchStatusUpdateSchema,
  memoryCreateSchema,
  memoryUpdateSchema,
  messageAddSchema,
  onboardingRequestSchema,
  preferencesUpdateSchema,
  profileUpsertSchema,
  recommendationDecisionSchema,
  suggestRequestSchema,
  voiceUpdateSchema,
} from "../../schema/sway";
import {
  getActiveDatePlans,
  getBoundaries,
  getConversation,
  getConversations,
  getDatePlans,
  getMatch,
  getMatches,
  getMemories,
  getMessages,
  getPreferences,
  getRecommendations,
  getTelegramLink,
  getTelegramLinkByCode,
  getVoiceProfile,
} from "./lib/queries";
import { enforceLimitByKey, rateLimit } from "./lib/rate-limit";
import { parseTelegramUpdate, sendTelegramMessage } from "./lib/telegram";
import { getUsageToday, runSwayTask } from "./lib/usage";

import type { User } from "@workspace/auth";

const requireUser = (user: User | undefined): string => {
  if (!user?.id) {
    throw new HttpException(HttpStatusCode.UNAUTHORIZED, {
      code: "error.unauthorized",
    });
  }

  return user.id;
};

const requireMatch = async (id: string, userId: string) => {
  const [match] = await getMatch({ id, userId });

  if (!match) {
    throw new HttpException(HttpStatusCode.NOT_FOUND, {
      code: "sway.matchNotFound",
    });
  }

  return match;
};

/** Drizzle returning() rows: the insert/update always yields ≥1 row. */
const first = <T>(rows: T[]): T => {
  const row = rows[0];

  if (!row) {
    throw new HttpException(HttpStatusCode.INTERNAL_SERVER_ERROR, {
      code: "sway.internal",
    });
  }

  return row;
};

const upsertPreferences = async (
  userId: string,
  values: Partial<typeof userPreferences.$inferInsert>,
) => {
  await db
    .insert(userPreferences)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: userPreferences.userId, set: values });
};

const upsertVoice = async (
  userId: string,
  values: Partial<typeof userVoiceProfiles.$inferInsert>,
) => {
  await db
    .insert(userVoiceProfiles)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: userVoiceProfiles.userId, set: values });
};

/** Timed pause counts as paused while pausedUntil is in the future. */
const isAutomationPaused = (settings: typeof automationSettings.$inferSelect) =>
  settings.paused ||
  (settings.pausedUntil !== null && settings.pausedUntil > new Date());

const ensureAutomationSettings = async (userId: string) => {
  const [existing] = await db
    .select()
    .from(automationSettings)
    .where(eq(automationSettings.userId, userId))
    .limit(1);

  if (existing) {
    return existing;
  }

  // Concurrent first loads race on the unique user_id index; the loser must
  // read the winner's row instead of surfacing a 23505 as a 500.
  const [created] = await db
    .insert(automationSettings)
    .values({ userId })
    .onConflictDoNothing({ target: automationSettings.userId })
    .returning();

  if (created) {
    return created;
  }

  return first(
    await db
      .select()
      .from(automationSettings)
      .where(eq(automationSettings.userId, userId))
      .limit(1),
  );
};

/** AI bucket: expensive endpoints. WRITE/READ buckets: cheap CRUD. */
const aiRateLimit = rateLimit({
  limit: 20,
  windowMs: 60_000,
  bucket: "sway-ai",
});
const writeRateLimit = rateLimit({
  limit: 60,
  windowMs: 60_000,
  bucket: "sway-write",
  // Only mutating requests. Reads have their own bucket; counting them here
  // let ordinary navigation deplete the write budget and 429 real writes.
  methods: ["POST", "PUT", "PATCH", "DELETE"],
});
const readRateLimit = rateLimit({
  // A dashboard fires ~8 parallel reads; 120/min per user caused false 429s
  // on fast navigation. 300/min still bounds abuse.
  limit: 300,
  windowMs: 60_000,
  bucket: "sway-read",
});

export const swayRouter = new Hono()
  /* ------------------------------- telegram webhook ------------------------ */
  .post("/telegram/webhook", async (c) => {
    const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
    const provided = c.req.header("x-telegram-bot-api-secret-token");

    let cachedBody: {
      message?: { chat?: { id?: number | string } };
    } = {};

    const secretBuffer = Buffer.from(secret ?? "");
    const providedBuffer = Buffer.from(provided ?? "");
    const secretMatches =
      secretBuffer.length > 0 &&
      secretBuffer.length === providedBuffer.length &&
      timingSafeEqual(secretBuffer, providedBuffer);

    if (!secretMatches) {
      throw new HttpException(HttpStatusCode.UNAUTHORIZED, {
        code: "sway.telegramUnauthorized",
      });
    }

    if (!process.env.TELEGRAM_BOT_TOKEN) {
      return c.json(
        { ok: false, error: "Telegram bot is not configured." },
        503,
      );
    }

    const update = await c.req.json().catch(() => null);
    cachedBody = (update ?? {}) as {
      message?: { chat?: { id?: number | string } };
    };
    // Per-chat limit — must run after the body is parsed so the key is real.
    enforceLimitByKey(
      `sway-telegram:${cachedBody.message?.chat?.id ?? "unknown"}`,
      { limit: 30, windowMs: 60_000 },
    );
    const command = update ? parseTelegramUpdate(update) : null;

    if (!command) {
      return c.json({ ok: true });
    }

    const [link] = await db
      .select()
      .from(telegramLinks)
      .where(eq(telegramLinks.chatId, command.chatId))
      .limit(1);

    const reply = async (text: string) =>
      sendTelegramMessage(command.chatId, text);

    if (command.command === "start") {
      const code = command.args[0];

      // Only private chats can be linked — group members must not control
      // someone's dating automation.
      if (command.chatType && command.chatType !== "private") {
        await reply(
          "SWAY can only be linked to a private chat with the bot, not a group.",
        );
        return c.json({ ok: true });
      }

      if (!command.senderId) {
        await reply("Cannot identify the sender of this message.");
        return c.json({ ok: true });
      }

      if (code) {
        const [pending] = await getTelegramLinkByCode(code);

        if (pending) {
          try {
            await db
              .update(telegramLinks)
              .set({
                chatId: command.chatId,
                telegramUserId: command.senderId,
                username: command.username,
                status: "linked",
                linkedAt: new Date(),
              })
              .where(eq(telegramLinks.id, pending.id));
          } catch (error) {
            // chat_id is globally unique — a chat bound to another account
            // must answer with guidance, not a 500 Telegram would retry.
            if (
              typeof error === "object" &&
              error !== null &&
              "code" in error &&
              (error as { code?: string }).code === "23505"
            ) {
              await reply(
                "This Telegram chat is already linked to a different SWAY account. Unlink it there first, then try again.",
              );
              return c.json({ ok: true });
            }
            throw error;
          }
          await reply(
            "SWAY linked. You will receive date reminders and approvals here. /help for commands.",
          );
        } else {
          await reply(
            "This link code is not valid anymore. Generate a new one in SWAY Settings → Telegram.",
          );
        }
      } else {
        await reply(
          "Open SWAY → Settings → Telegram to get your link code, then send /start <code>.",
        );
      }

      return c.json({ ok: true });
    }

    if (!link || link.status !== "linked") {
      await reply(
        "This chat is not linked to a SWAY account yet. Send /start <code> from Settings → Telegram.",
      );
      return c.json({ ok: true });
    }

    // Commands only from the Telegram account that linked this chat. Fail
    // closed: rows linked before `telegram_user_id` existed must not skip it.
    if (!link.telegramUserId || command.senderId !== link.telegramUserId) {
      await reply("Only the account that linked this chat can use commands.");
      return c.json({ ok: true });
    }

    const userId = link.userId;

    switch (command.command) {
      case "status": {
        const settings = await ensureAutomationSettings(userId);
        const plans = await getActiveDatePlans(userId);
        await reply(
          `Automation: ${isAutomationPaused(settings) ? "paused" : settings.mode} · Upcoming dates: ${plans.length}.`,
        );
        break;
      }
      case "pause":
        await db
          .update(automationSettings)
          .set({ paused: true })
          .where(eq(automationSettings.userId, userId));
        await reply("Automation paused. /resume to turn it back on.");
        break;
      case "resume":
        await db
          .update(automationSettings)
          .set({ paused: false, pausedUntil: null })
          .where(eq(automationSettings.userId, userId));
        await reply("Automation resumed.");
        break;
      case "plans": {
        const plans = await getActiveDatePlans(userId);
        // Privacy default: counts and timing only, no names or activity text.
        const next = plans.find((plan) => plan.plannedFor);
        await reply(
          plans.length
            ? `Upcoming dates: ${plans.length}${next?.plannedFor ? `, next ${next.plannedFor.toISOString().slice(0, 16).replace("T", " ")}` : ""}.`
            : "No upcoming dates yet.",
        );
        break;
      }
      case "summary": {
        const recs = await getRecommendations(userId);
        const pending = recs.filter((r) => r.status === "pending");
        await reply(
          `You have ${pending.length} pending recommendation${pending.length === 1 ? "" : "s"} and ${recs.length - pending.length} snoozed.`,
        );
        break;
      }
      case "approve":
      case "reject": {
        const recId = command.args[0];
        if (!recId) {
          await reply(`Usage: /${command.command} <recommendation id>.`);
          break;
        }
        const [rec] = await db
          .select()
          .from(aiRecommendations)
          .where(
            and(
              eq(aiRecommendations.id, recId),
              eq(aiRecommendations.userId, userId),
            ),
          )
          .limit(1);

        if (!rec || rec.status !== "pending") {
          await reply("That recommendation is no longer pending.");
          break;
        }

        // Telegram decisions go through the same gate and audit trail as the
        // HTTP route; /pause must stop approvals here too.
        const settings = await ensureAutomationSettings(userId);
        if (isAutomationPaused(settings) || settings.mode === "off") {
          await reply(
            "Automation is off or paused — switch it on in Settings first.",
          );
          break;
        }

        const decision = command.command === "approve" ? "approved" : "skipped";
        try {
          await db.transaction(async (tx) => {
            await tx.insert(actionLogs).values({
              userId,
              recommendationId: rec.id,
              actionKey: `${rec.type}:${decision}`,
              status: "ok",
              idempotencyKey: `telegram:${rec.id}:${rec.status}:${decision}`,
            });

            await tx
              .update(aiRecommendations)
              .set({ status: decision })
              .where(eq(aiRecommendations.id, rec.id));
          });
        } catch (error) {
          if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "23505"
          ) {
            await reply("Already applied.");
            break;
          }
          throw error;
        }

        await reply(
          command.command === "approve"
            ? "Approved in SWAY."
            : "Skipped in SWAY.",
        );
        break;
      }
      default:
        await reply(
          "Commands: /status · /summary · /plans · /pause · /resume · /approve <id> · /reject <id>",
        );
    }

    return c.json({ ok: true });
  })

  /* --------------------------------- authed ------------------------------- */
  .use(enforceAuth)
  .use(writeRateLimit)

  .post("/onboarding", validate("json", onboardingRequestSchema), async (c) => {
    const userId = requireUser(c.var.user);
    const body = c.req.valid("json");

    await upsertPreferences(userId, {
      datingGoal: body.datingGoal,
      seeking: body.seeking,
      languages: body.languages,
      ageMin: body.ageMin,
      ageMax: body.ageMax,
    });
    // voice is optional in the contract — an empty upsert would throw
    // drizzle's "No values to set" when a voice profile already exists.
    if (body.voice) {
      await upsertVoice(userId, body.voice);
    }
    await ensureAutomationSettings(userId);
    await db
      .update(automationSettings)
      .set({ mode: body.automationMode })
      .where(eq(automationSettings.userId, userId));

    // Onboarding is a replace operation, not an append: re-submitting must
    // not duplicate every boundary.
    await db.transaction(async (tx) => {
      await tx.delete(userBoundaries).where(eq(userBoundaries.userId, userId));

      if (body.boundaries.length) {
        await tx.insert(userBoundaries).values(
          body.boundaries.map((b) => ({
            userId,
            category: b.category,
            rule: b.rule,
          })),
        );
      }
    });

    // §15: onboarding completion (north-star funnel start).
    track("sway_onboarding_completed", { distinctId: userId });

    return c.json({ ok: true });
  })

  .get("/preferences", readRateLimit, async (c) => {
    const userId = requireUser(c.var.user);

    // Independent reads — run them concurrently; this endpoint is fetched on
    // every dashboard screen.
    const [[prefs], boundaries, [voice]] = await Promise.all([
      getPreferences(userId),
      getBoundaries(userId),
      getVoiceProfile(userId),
    ]);

    return c.json({
      preferences: prefs ?? null,
      boundaries,
      voice: voice ?? null,
    });
  })

  .patch(
    "/preferences",
    validate("json", preferencesUpdateSchema),
    async (c) => {
      const userId = requireUser(c.var.user);
      const body = c.req.valid("json");

      // All-optional schema — an empty patch must not hit drizzle's set().
      if (!Object.values(body).some((value) => value !== undefined)) {
        throw new HttpException(HttpStatusCode.BAD_REQUEST, {
          code: "sway.noChanges",
        });
      }

      await upsertPreferences(userId, body);
      return c.json({ ok: true });
    },
  )

  .patch("/voice", validate("json", voiceUpdateSchema), async (c) => {
    const userId = requireUser(c.var.user);
    const body = c.req.valid("json");

    if (!Object.values(body).some((value) => value !== undefined)) {
      throw new HttpException(HttpStatusCode.BAD_REQUEST, {
        code: "sway.noChanges",
      });
    }

    await upsertVoice(userId, body);
    return c.json({ ok: true });
  })

  .get("/boundaries", readRateLimit, async (c) => {
    const userId = requireUser(c.var.user);
    return c.json(await getBoundaries(userId));
  })

  .post("/boundaries", validate("json", boundaryCreateSchema), async (c) => {
    const userId = requireUser(c.var.user);
    const [created] = await db
      .insert(userBoundaries)
      .values({ userId, ...c.req.valid("json") })
      .returning();
    return c.json(created);
  })

  .delete(
    "/boundaries/:id",
    validate("param", z.object({ id: z.string().min(1) })),
    async (c) => {
      const userId = requireUser(c.var.user);
      await db
        .delete(userBoundaries)
        .where(
          and(
            eq(userBoundaries.id, c.req.valid("param").id),
            eq(userBoundaries.userId, userId),
          ),
        );
      return c.json({ ok: true });
    },
  )

  /* --------------------------------- profile ------------------------------ */
  .get("/profile", readRateLimit, async (c) => {
    const userId = requireUser(c.var.user);
    const [profile] = await db
      .select()
      .from(datingProfiles)
      .where(eq(datingProfiles.userId, userId))
      .orderBy(desc(datingProfiles.updatedAt))
      .limit(1);
    return c.json(profile ?? null);
  })

  .put("/profile", validate("json", profileUpsertSchema), async (c) => {
    const userId = requireUser(c.var.user);
    const body = c.req.valid("json");
    // Conflict-target upsert: concurrent first-saves collide on the
    // user-unique constraint instead of inserting duplicate profiles.
    const [saved] = await db
      .insert(datingProfiles)
      .values({ userId, ...body })
      .onConflictDoUpdate({
        target: datingProfiles.userId,
        set: body,
      })
      .returning();
    return c.json(saved);
  })

  .post("/profile/analyze", aiRateLimit, async (c) => {
    const userId = requireUser(c.var.user);
    const [profile] = await db
      .select()
      .from(datingProfiles)
      .where(eq(datingProfiles.userId, userId))
      .limit(1);

    if (!profile) {
      throw new HttpException(HttpStatusCode.NOT_FOUND, {
        code: "sway.profileNotFound",
      });
    }

    const result = await runSwayTask({
      task: "analyze-profile",
      userId,
      input: {
        displayName: profile.displayName,
        bio: profile.bio ?? "",
        prompts: profile.prompts ?? [],
        photoCount: profile.photos?.length ?? 0,
        languages: (profile.languages ?? ["en"]) as Array<"en" | "ar">,
      },
    });

    return c.json(result);
  })

  .post("/profile/improve-bio", aiRateLimit, async (c) => {
    const userId = requireUser(c.var.user);
    const [profile] = await db
      .select()
      .from(datingProfiles)
      .where(eq(datingProfiles.userId, userId))
      .limit(1);

    if (!profile) {
      throw new HttpException(HttpStatusCode.NOT_FOUND, {
        code: "sway.profileNotFound",
      });
    }

    const result = await runSwayTask({
      task: "improve-bio",
      userId,
      input: {
        displayName: profile.displayName,
        bio: profile.bio ?? "",
        prompts: profile.prompts ?? [],
        photoCount: profile.photos?.length ?? 0,
        languages: (profile.languages ?? ["en"]) as Array<"en" | "ar">,
      },
    });

    return c.json(result);
  })

  /* --------------------------------- matches ------------------------------ */
  .get("/matches", readRateLimit, async (c) => {
    const userId = requireUser(c.var.user);
    return c.json(await getMatches(userId, ["saved", "dating"]));
  })

  .post(
    "/matches",
    aiRateLimit,
    validate("json", matchImportSchema),
    async (c) => {
      const userId = requireUser(c.var.user);
      const body = c.req.valid("json");

      const [ownProfile] = await db
        .select({ bio: datingProfiles.bio })
        .from(datingProfiles)
        .where(eq(datingProfiles.userId, userId))
        .limit(1);

      const compatibility = await runSwayTask({
        task: "compatibility",
        userId,
        input: {
          matchName: body.displayName,
          matchInterests: body.interests,
          matchBio: body.bio,
          userBio: ownProfile?.bio ?? "",
          userInterests: body.userInterests,
        },
      });

      const [match] = await db
        .insert(matches)
        .values({
          userId,
          displayName: body.displayName,
          platform: body.platform,
          age: body.age,
          bio: body.bio,
          prompts: body.prompts,
          photos: body.photos,
          interests: body.interests,
          sharedInterests: compatibility.data.sharedInterests,
          compatibility: {
            score: compatibility.data.score,
            reasons: compatibility.data.reasons,
          },
          status: body.status,
        })
        .returning();

      return c.json({ match, notes: compatibility.notes });
    },
  )

  .get(
    "/matches/:id",
    readRateLimit,
    validate("param", z.object({ id: z.string().min(1) })),
    async (c) => {
      const userId = requireUser(c.var.user);
      const match = await requireMatch(c.req.valid("param").id, userId);
      const [conversation] = await db
        .select()
        .from(conversations)
        .where(
          and(
            eq(conversations.matchId, match.id),
            eq(conversations.userId, userId),
          ),
        )
        .limit(1);
      const memories = await getMemories({ userId, matchId: match.id });

      return c.json({
        match,
        conversationId: conversation?.id ?? null,
        memories,
      });
    },
  )

  .patch(
    "/matches/:id",
    validate("param", z.object({ id: z.string().min(1) })),
    validate("json", matchStatusUpdateSchema),
    async (c) => {
      const userId = requireUser(c.var.user);
      await requireMatch(c.req.valid("param").id, userId);
      const [updated] = await db
        .update(matches)
        .set({ status: c.req.valid("json").status })
        .where(
          and(
            eq(matches.id, c.req.valid("param").id),
            eq(matches.userId, userId),
          ),
        )
        .returning();
      return c.json(updated);
    },
  )

  .delete(
    "/matches/:id",
    validate("param", z.object({ id: z.string().min(1) })),
    async (c) => {
      const userId = requireUser(c.var.user);
      await db
        .delete(matches)
        .where(
          and(
            eq(matches.id, c.req.valid("param").id),
            eq(matches.userId, userId),
          ),
        );
      return c.json({ ok: true });
    },
  )

  /* ------------------------------ conversations --------------------------- */
  .get("/conversations", readRateLimit, async (c) => {
    const userId = requireUser(c.var.user);
    return c.json(await getConversations(userId));
  })

  .post(
    "/matches/:id/conversation",
    validate("param", z.object({ id: z.string().min(1) })),
    async (c) => {
      const userId = requireUser(c.var.user);
      const match = await requireMatch(c.req.valid("param").id, userId);
      const [existing] = await db
        .select()
        .from(conversations)
        .where(
          and(
            eq(conversations.matchId, match.id),
            eq(conversations.userId, userId),
          ),
        )
        .limit(1);

      if (existing) {
        return c.json(existing);
      }

      // Same create-if-missing race as automation settings; the unique
      // (user_id, match_id) index decides, and the loser returns the row.
      const [created] = await db
        .insert(conversations)
        .values({ userId, matchId: match.id, platform: match.platform })
        .onConflictDoNothing({
          target: [conversations.userId, conversations.matchId],
        })
        .returning();

      if (created) {
        return c.json(created);
      }

      const [raced] = await db
        .select()
        .from(conversations)
        .where(
          and(
            eq(conversations.matchId, match.id),
            eq(conversations.userId, userId),
          ),
        )
        .limit(1);

      return c.json(raced);
    },
  )

  .get(
    "/conversations/:id",
    readRateLimit,
    validate("param", z.object({ id: z.string().min(1) })),
    async (c) => {
      const userId = requireUser(c.var.user);
      const [conversation] = await getConversation({
        id: c.req.valid("param").id,
        userId,
      });

      if (!conversation) {
        throw new HttpException(HttpStatusCode.NOT_FOUND, {
          code: "sway.conversationNotFound",
        });
      }

      const match = await requireMatch(conversation.matchId, userId);
      const msgs = await getMessages(conversation.id);
      const memories = await getMemories({
        userId,
        matchId: conversation.matchId,
      });

      return c.json({ conversation, match, messages: msgs, memories });
    },
  )

  .post(
    "/conversations/:id/messages",
    validate("param", z.object({ id: z.string().min(1) })),
    validate("json", messageAddSchema),
    async (c) => {
      const userId = requireUser(c.var.user);
      const [conversation] = await getConversation({
        id: c.req.valid("param").id,
        userId,
      });

      if (!conversation) {
        throw new HttpException(HttpStatusCode.NOT_FOUND, {
          code: "sway.conversationNotFound",
        });
      }

      const body = c.req.valid("json");
      const created = first(
        await db
          .insert(messagesTable)
          .values({
            conversationId: conversation.id,
            role: body.role,
            content: body.content,
            language:
              detectLanguage(body.content) === "mixed"
                ? "en"
                : detectLanguage(body.content),
            sentAt: body.sentAt ? new Date(body.sentAt) : new Date(),
          })
          .returning(),
      );

      await db
        .update(conversations)
        .set({ lastMessageAt: created.sentAt, status: "active" })
        .where(eq(conversations.id, conversation.id));

      return c.json(created);
    },
  )

  .post(
    "/conversations/:id/suggest",
    aiRateLimit,
    validate("param", z.object({ id: z.string().min(1) })),
    validate("json", suggestRequestSchema),
    async (c) => {
      const userId = requireUser(c.var.user);
      const [conversation] = await getConversation({
        id: c.req.valid("param").id,
        userId,
      });

      if (!conversation) {
        throw new HttpException(HttpStatusCode.NOT_FOUND, {
          code: "sway.conversationNotFound",
        });
      }

      const match = await requireMatch(conversation.matchId, userId);
      const [voice] = await getVoiceProfile(userId);
      const msgs = await getMessages(conversation.id);
      // Saved memories about this match ground the coach in real history.
      // getMemories returns pinned + newest first — keep that head, not the tail.
      const memories = await getMemories({ userId, matchId: match.id });
      const memoryContents = memories.slice(0, 20).map((m) => m.content);

      if (c.req.valid("json").kind === "opener" && msgs.length > 0) {
        throw new HttpException(HttpStatusCode.BAD_REQUEST, {
          code: "sway.openerOnlyForEmpty",
        });
      }
      // A reply needs conversation context — without it the AI task's
      // messages.min(1) would surface as an uncaught 500.
      if (c.req.valid("json").kind === "reply" && msgs.length === 0) {
        throw new HttpException(HttpStatusCode.BAD_REQUEST, {
          code: "sway.replyRequiresMessages",
        });
      }

      const lastMessage = msgs[msgs.length - 1];
      // "mixed" means auto-detect: pick the dominant language from the last
      // message instead of silently defaulting to English.
      const requestedLanguage = c.req.valid("json").language;
      const language =
        requestedLanguage && requestedLanguage !== "mixed"
          ? requestedLanguage
          : lastMessage
            ? detectLanguage(lastMessage.content)
            : "en";
      const safeLanguage: "en" | "ar" = language === "ar" ? "ar" : "en";

      const result =
        c.req.valid("json").kind === "opener"
          ? await runSwayTask({
              task: "opener",
              userId,
              input: {
                matchName: match.displayName,
                matchProfile: `${match.bio ?? ""} ${(match.interests ?? []).join(", ")}`,
                sharedInterests: match.sharedInterests ?? [],
                language: safeLanguage,
                voice: {
                  tone: voice?.tone ?? "warm",
                  formality: voice?.formality ?? "casual",
                  humor: voice?.humor ?? "light",
                  emojiUse: voice?.emojiUse ?? "occasional",
                },
                samples: voice?.sampleSnippets ?? [],
                memories: memoryContents,
              },
            })
          : await runSwayTask({
              task: "reply-suggestions",
              userId,
              input: {
                matchName: match.displayName,
                matchProfile: `${match.bio ?? ""} ${(match.interests ?? []).join(", ")}`,
                sharedInterests: match.sharedInterests ?? [],
                messages: msgs.slice(-30).map((m) => ({
                  role: m.role,
                  content: m.content,
                  language: m.language === "ar" ? "ar" : "en",
                })),
                language: safeLanguage,
                voice: {
                  tone: voice?.tone ?? "warm",
                  formality: voice?.formality ?? "casual",
                  humor: voice?.humor ?? "light",
                  emojiUse: voice?.emojiUse ?? "occasional",
                },
                samples: voice?.sampleSnippets ?? [],
                memories: memoryContents,
              },
            });

      return c.json(result);
    },
  )

  .post(
    "/conversations/:id/summarize",
    aiRateLimit,
    validate("param", z.object({ id: z.string().min(1) })),
    async (c) => {
      const userId = requireUser(c.var.user);
      const [conversation] = await getConversation({
        id: c.req.valid("param").id,
        userId,
      });

      if (!conversation) {
        throw new HttpException(HttpStatusCode.NOT_FOUND, {
          code: "sway.conversationNotFound",
        });
      }

      const match = await requireMatch(conversation.matchId, userId);
      const msgs = await getMessages(conversation.id);

      if (msgs.length === 0) {
        return c.json({
          data: {
            summary: "No messages yet.",
            openThreads: [],
            tone: "friendly",
          },
          engine: "none",
          model: null,
          notes: [],
        });
      }

      const result = await runSwayTask({
        task: "summarize-conversation",
        userId,
        input: {
          matchName: match.displayName,
          messages: msgs.slice(-100).map((m) => ({
            role: m.role,
            content: m.content,
            language: m.language === "ar" ? "ar" : "en",
          })),
          previousSummary: conversation.summary ?? undefined,
        },
      });

      await db
        .update(conversations)
        .set({ summary: result.data.summary, summaryUpdatedAt: new Date() })
        .where(eq(conversations.id, conversation.id));

      return c.json(result);
    },
  )

  /* ----------------------------- recommendations -------------------------- */
  .get("/recommendations", readRateLimit, async (c) => {
    const userId = requireUser(c.var.user);
    return c.json(await getRecommendations(userId));
  })

  .post("/recommendations/refresh", aiRateLimit, async (c) => {
    const userId = requireUser(c.var.user);
    const [voice] = await getVoiceProfile(userId);
    const activeMatches = await getMatches(userId, ["saved", "dating"]);
    const created = [];
    const [ownProfile] = await db
      .select()
      .from(datingProfiles)
      .where(eq(datingProfiles.userId, userId))
      .limit(1);
    const hasOwnProfile = Boolean(ownProfile);

    for (const match of activeMatches.slice(0, 5)) {
      const [conversation] = await db
        .select()
        .from(conversations)
        .where(
          and(
            eq(conversations.matchId, match.id),
            eq(conversations.userId, userId),
          ),
        )
        .limit(1);
      const msgs = conversation ? await getMessages(conversation.id) : [];
      const [existingPending] = await db
        .select()
        .from(aiRecommendations)
        .where(
          and(
            eq(aiRecommendations.matchId, match.id),
            eq(aiRecommendations.userId, userId),
            or(
              eq(aiRecommendations.status, "pending"),
              and(
                eq(aiRecommendations.status, "snoozed"),
                gt(aiRecommendations.snoozedUntil, new Date()),
              ),
            ),
          ),
        )
        .limit(1);

      if (existingPending) {
        continue;
      }

      const [datePlan] = await db
        .select()
        .from(datePlans)
        .where(
          and(
            eq(datePlans.matchId, match.id),
            eq(datePlans.userId, userId),
            inArray(datePlans.status, ["proposed", "accepted", "confirmed"]),
          ),
        )
        .limit(1);

      if (datePlan) {
        continue;
      }

      const last = msgs[msgs.length - 1];
      const memories = await getMemories({ userId, matchId: match.id });
      const result = await runSwayTask({
        task: "next-best-action",
        userId,
        input: {
          matchName: match.displayName,
          sharedInterests: match.sharedInterests ?? [],
          messages: msgs.slice(-40).map((m) => ({
            role: m.role,
            content: m.content,
            language: m.language === "ar" ? "ar" : "en",
          })),
          lastMessageAgeHours: last
            ? Math.max(0, (Date.now() - last.sentAt.getTime()) / 3_600_000)
            : 0,
          lastMessageFromThem: last?.role === "them",
          hasProfile: hasOwnProfile,
          hasDatePlan: Boolean(datePlan),
          language: voice?.languages?.includes("ar") ? "ar" : "en",
          memories: memories.slice(0, 20).map((m) => m.content),
        },
      });

      const [rec] = await db
        .insert(aiRecommendations)
        .values({
          userId,
          matchId: match.id,
          type: result.data.type,
          action: result.data.action,
          why: result.data.why,
          draft: result.data.draft
            ? {
                text: result.data.draft,
                language: result.data.draftLanguage ?? "en",
              }
            : null,
          engine: result.engine,
          model: result.model,
        })
        .returning();
      created.push({ recommendation: rec, notes: result.notes });
    }

    return c.json({ created, count: created.length });
  })

  .post(
    "/recommendations/:id/decision",
    validate("param", z.object({ id: z.string().min(1) })),
    validate("json", recommendationDecisionSchema),
    async (c) => {
      const userId = requireUser(c.var.user);
      const body = c.req.valid("json");
      const [rec] = await db
        .select()
        .from(aiRecommendations)
        .where(
          and(
            eq(aiRecommendations.id, c.req.valid("param").id),
            eq(aiRecommendations.userId, userId),
          ),
        )
        .limit(1);

      if (
        !rec ||
        (rec.status !== "pending" &&
          !(
            rec.status === "snoozed" &&
            rec.snoozedUntil &&
            rec.snoozedUntil > new Date()
          ))
      ) {
        throw new HttpException(HttpStatusCode.NOT_FOUND, {
          code: "sway.recommendationNotFound",
        });
      }

      const settings = await ensureAutomationSettings(userId);
      if (isAutomationPaused(settings) || settings.mode === "off") {
        throw new HttpException(HttpStatusCode.FORBIDDEN, {
          code: "sway.automationPaused",
          message:
            "Automation is off or paused — switch it on in Settings to apply actions.",
        });
      }

      // Keyed by the transition, not just the recommendation: keying by id
      // alone let a first "snoozed" write block every later decision with a
      // permanent 409. The current snoozedUntil keeps snooze extensions
      // distinct while double-clicks of the same extension still dedupe.
      const idempotencyKey = `decision:${rec.id}:${rec.status}:${body.decision}:${rec.snoozedUntil?.getTime() ?? "none"}`;
      const draftText = body.editedDraft ?? rec.draft?.text;
      let datePlanId: string | null = null;

      // One transaction; the unique idempotency_key arbitrates concurrent
      // double-clicks instead of a check-then-act race.
      try {
        await db.transaction(async (tx) => {
          await tx.insert(actionLogs).values({
            userId,
            recommendationId: rec.id,
            actionKey: `${rec.type}:${body.decision}`,
            status: "ok",
            idempotencyKey,
            detail: draftText?.slice(0, 200),
          });

          if (body.decision === "approved" || body.decision === "edited") {
            if (rec.type === "ask_out" && rec.matchId && draftText) {
              // Keep the one-live-plan-per-match invariant here too: approving
              // a recommendation must not bypass POST /dates' duplicate guard.
              const [active] = await tx
                .select({ id: datePlans.id })
                .from(datePlans)
                .where(
                  and(
                    eq(datePlans.userId, userId),
                    eq(datePlans.matchId, rec.matchId),
                    inArray(datePlans.status, [
                      "proposed",
                      "accepted",
                      "confirmed",
                    ]),
                  ),
                )
                .limit(1);

              if (active) {
                datePlanId = active.id;
              } else {
                const plan = first(
                  await tx
                    .insert(datePlans)
                    .values({
                      userId,
                      matchId: rec.matchId,
                      activity: "Coffee",
                      invitationDraft: draftText,
                      status: "proposed",
                    })
                    .returning(),
                );
                datePlanId = plan.id;
              }
            }

            await tx
              .update(aiRecommendations)
              .set({
                status: body.decision === "edited" ? "edited" : "approved",
                ...(body.editedDraft
                  ? {
                      draft: {
                        text: body.editedDraft,
                        language: rec.draft?.language ?? "en",
                      },
                    }
                  : {}),
              })
              .where(eq(aiRecommendations.id, rec.id));

            // Learn from acceptance: reinforce voice samples for style learning.
            if (draftText) {
              const [voice] = await getVoiceProfile(userId);
              const snippets = [
                ...(voice?.sampleSnippets ?? []),
                draftText,
              ].slice(-10);
              await tx
                .insert(userVoiceProfiles)
                .values({ userId, sampleSnippets: snippets })
                .onConflictDoUpdate({
                  target: userVoiceProfiles.userId,
                  set: { sampleSnippets: snippets },
                });
            }
          } else if (body.decision === "snoozed") {
            await tx
              .update(aiRecommendations)
              .set({
                status: "snoozed",
                snoozedUntil: new Date(
                  Date.now() + body.snoozeHours * 3_600_000,
                ),
              })
              .where(eq(aiRecommendations.id, rec.id));
          } else {
            await tx
              .update(aiRecommendations)
              .set({ status: "skipped" })
              .where(eq(aiRecommendations.id, rec.id));
          }
        });
      } catch (error) {
        if (
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          (error as { code?: string }).code === "23505"
        ) {
          throw new HttpException(HttpStatusCode.CONFLICT, {
            code: "sway.duplicateAction",
          });
        }
        throw error;
      }

      // §15: recommendation acceptance (free tier conversion signal).
      track("sway_recommendation_decision", {
        distinctId: userId,
        decision: body.decision,
        type: rec.type,
      });

      return c.json({ ok: true, datePlanId });
    },
  )

  /* --------------------------------- dates -------------------------------- */
  .get("/dates", readRateLimit, async (c) => {
    const userId = requireUser(c.var.user);
    return c.json(await getDatePlans(userId));
  })

  .post("/dates", validate("json", datePlanCreateSchema), async (c) => {
    const userId = requireUser(c.var.user);
    const body = c.req.valid("json");
    await requireMatch(body.matchId, userId);

    // One live plan per match — a double submit must not double-book.
    const [activePlan] = await db
      .select()
      .from(datePlans)
      .where(
        and(
          eq(datePlans.matchId, body.matchId),
          eq(datePlans.userId, userId),
          inArray(datePlans.status, ["proposed", "accepted", "confirmed"]),
        ),
      )
      .limit(1);

    if (activePlan) {
      throw new HttpException(HttpStatusCode.CONFLICT, {
        code: "sway.duplicateAction",
        message: "An active date plan already exists for this match.",
      });
    }

    const [plan] = await db
      .insert(datePlans)
      .values({
        userId,
        matchId: body.matchId,
        activity: body.activity,
        invitationDraft: body.invitationDraft,
        plannedFor: body.plannedFor ? new Date(body.plannedFor) : null,
        location: body.location,
        notes: body.notes,
      })
      .returning();

    await db
      .update(matches)
      .set({ status: "dating" })
      .where(and(eq(matches.id, body.matchId), eq(matches.userId, userId)));

    // §15: date invitations (north-star input).
    track("sway_date_planned", { distinctId: userId, activity: body.activity });

    return c.json(plan);
  })

  .patch(
    "/dates/:id",
    validate("param", z.object({ id: z.string().min(1) })),
    validate("json", datePlanUpdateSchema),
    async (c) => {
      const userId = requireUser(c.var.user);
      const body = c.req.valid("json");
      const [plan] = await db
        .select()
        .from(datePlans)
        .where(
          and(
            eq(datePlans.id, c.req.valid("param").id),
            eq(datePlans.userId, userId),
          ),
        )
        .limit(1);

      if (!plan) {
        throw new HttpException(HttpStatusCode.NOT_FOUND, {
          code: "sway.dateNotFound",
        });
      }

      const [updated] = await db
        .update(datePlans)
        .set({
          ...(body.status ? { status: body.status } : {}),
          ...(body.plannedFor ? { plannedFor: new Date(body.plannedFor) } : {}),
          ...(body.location !== undefined ? { location: body.location } : {}),
          ...(body.notes !== undefined ? { notes: body.notes } : {}),
        })
        .where(eq(datePlans.id, plan.id))
        .returning();

      if (body.status === "cancelled") {
        await db
          .update(matches)
          .set({ status: "saved" })
          .where(and(eq(matches.id, plan.matchId), eq(matches.userId, userId)));
      }

      // §15: confirmed dates — the north-star metric.
      if (body.status === "confirmed") {
        track("sway_date_confirmed", { distinctId: userId });
      }

      return c.json(updated);
    },
  )

  /* -------------------------------- memory -------------------------------- */
  .get(
    "/memory",
    readRateLimit,
    validate("query", z.object({ matchId: z.string().max(64).optional() })),
    async (c) => {
      const userId = requireUser(c.var.user);
      const matchId = c.req.valid("query").matchId;
      return c.json(
        await getMemories({ userId, matchId: matchId || undefined }),
      );
    },
  )

  .post("/memory", validate("json", memoryCreateSchema), async (c) => {
    const userId = requireUser(c.var.user);
    const body = c.req.valid("json");
    await requireMatch(body.matchId, userId);

    // Same content for the same match is almost always a double-submit —
    // reject instead of accumulating identical rows.
    const [existing] = await db
      .select({ id: matchMemories.id })
      .from(matchMemories)
      .where(
        and(
          eq(matchMemories.userId, userId),
          eq(matchMemories.matchId, body.matchId),
          eq(matchMemories.content, body.content),
        ),
      )
      .limit(1);

    if (existing) {
      throw new HttpException(HttpStatusCode.CONFLICT, {
        code: "sway.duplicateMemory",
        message: "You already saved this exact memory for this match.",
      });
    }

    const [created] = await db
      .insert(matchMemories)
      .values({
        userId,
        matchId: body.matchId,
        kind: body.kind,
        content: body.content,
        pinned: body.pinned,
      })
      .returning();
    return c.json(created);
  })

  .patch(
    "/memory/:id",
    validate("param", z.object({ id: z.string().min(1) })),
    validate("json", memoryUpdateSchema),
    async (c) => {
      const userId = requireUser(c.var.user);
      const [updated] = await db
        .update(matchMemories)
        .set(c.req.valid("json"))
        .where(
          and(
            eq(matchMemories.id, c.req.valid("param").id),
            eq(matchMemories.userId, userId),
          ),
        )
        .returning();

      if (!updated) {
        throw new HttpException(HttpStatusCode.NOT_FOUND, {
          code: "sway.memoryNotFound",
        });
      }

      return c.json(updated);
    },
  )

  .delete(
    "/memory/:id",
    validate("param", z.object({ id: z.string().min(1) })),
    async (c) => {
      const userId = requireUser(c.var.user);
      await db
        .delete(matchMemories)
        .where(
          and(
            eq(matchMemories.id, c.req.valid("param").id),
            eq(matchMemories.userId, userId),
          ),
        );
      return c.json({ ok: true });
    },
  )

  /* ------------------------------- automation ------------------------------ */
  .get("/automation", readRateLimit, async (c) => {
    const userId = requireUser(c.var.user);
    const settings = await ensureAutomationSettings(userId);
    const permissions = await db
      .select()
      .from(automationPermissions)
      .where(eq(automationPermissions.userId, userId));
    const logs = await db
      .select()
      .from(actionLogs)
      .where(eq(actionLogs.userId, userId))
      .orderBy(desc(actionLogs.createdAt))
      .limit(50);

    return c.json({ settings, permissions, logs });
  })

  .patch("/automation", validate("json", automationUpdateSchema), async (c) => {
    const userId = requireUser(c.var.user);
    await ensureAutomationSettings(userId);
    const body = c.req.valid("json");
    const [updated] = await db
      .update(automationSettings)
      .set({
        ...(body.mode ? { mode: body.mode } : {}),
        ...(body.dailyLimit ? { dailyLimit: body.dailyLimit } : {}),
        ...(body.paused !== undefined
          ? {
              paused: body.paused,
              // Un-pausing also clears a timed pause.
              ...(body.paused ? {} : { pausedUntil: null }),
            }
          : {}),
        ...(body.pausedUntil
          ? { pausedUntil: new Date(body.pausedUntil) }
          : {}),
      })
      .where(eq(automationSettings.userId, userId))
      .returning();
    return c.json(updated);
  })

  .put(
    "/automation/permissions",
    validate("json", automationPermissionUpdateSchema),
    async (c) => {
      const userId = requireUser(c.var.user);
      const body = c.req.valid("json");
      await db
        .insert(automationPermissions)
        .values({
          userId,
          actionKey: body.actionKey,
          platform: body.platform,
          allowed: body.allowed,
        })
        .onConflictDoUpdate({
          target: [
            automationPermissions.userId,
            automationPermissions.actionKey,
            automationPermissions.platform,
          ],
          set: { allowed: body.allowed, updatedAt: new Date() },
        });
      return c.json({ ok: true });
    },
  )

  /* --------------------------- automation rules --------------------------- */
  .get("/automation/rules", readRateLimit, async (c) => {
    const userId = requireUser(c.var.user);
    return c.json(
      await db
        .select()
        .from(automationRules)
        .where(eq(automationRules.userId, userId))
        .orderBy(desc(automationRules.createdAt)),
    );
  })

  .post(
    "/automation/rules",
    validate("json", automationRuleCreateSchema),
    async (c) => {
      const userId = requireUser(c.var.user);
      const [created] = await db
        .insert(automationRules)
        .values({ userId, ...c.req.valid("json") })
        .returning();
      return c.json(created);
    },
  )

  .patch(
    "/automation/rules/:id",
    validate("param", z.object({ id: z.string().min(1) })),
    validate("json", automationRuleUpdateSchema),
    async (c) => {
      const userId = requireUser(c.var.user);
      const body = c.req.valid("json");

      // All fields optional — an empty patch must not reach drizzle's set().
      if (!Object.values(body).some((value) => value !== undefined)) {
        throw new HttpException(HttpStatusCode.BAD_REQUEST, {
          code: "sway.ruleNoChanges",
        });
      }

      const [updated] = await db
        .update(automationRules)
        .set(body)
        .where(
          and(
            eq(automationRules.id, c.req.valid("param").id),
            eq(automationRules.userId, userId),
          ),
        )
        .returning();

      if (!updated) {
        throw new HttpException(HttpStatusCode.NOT_FOUND, {
          code: "sway.ruleNotFound",
        });
      }

      return c.json(updated);
    },
  )

  .delete(
    "/automation/rules/:id",
    validate("param", z.object({ id: z.string().min(1) })),
    async (c) => {
      const userId = requireUser(c.var.user);
      // Same 404-on-missing-or-foreign contract as the PATCH above.
      const [deleted] = await db
        .delete(automationRules)
        .where(
          and(
            eq(automationRules.id, c.req.valid("param").id),
            eq(automationRules.userId, userId),
          ),
        )
        .returning({ id: automationRules.id });

      if (!deleted) {
        throw new HttpException(HttpStatusCode.NOT_FOUND, {
          code: "sway.ruleNotFound",
        });
      }

      return c.json({ ok: true });
    },
  )

  .get("/usage", readRateLimit, async (c) => {
    const userId = requireUser(c.var.user);

    return c.json(await getUsageToday(userId));
  })

  /* -------------------------------- feedback ------------------------------- */
  .post("/feedback", validate("json", feedbackCreateSchema), async (c) => {
    const userId = requireUser(c.var.user);
    const body = c.req.valid("json");
    const [created] = await db
      .insert(feedback)
      .values({
        userId,
        subjectType: body.subjectType,
        subjectId: body.subjectId ?? null,
        rating: body.rating,
        comment: body.comment ?? null,
        usedForLearning: body.usedForLearning,
      })
      .returning();

    // §15: conversation-quality feedback signal.
    track("sway_feedback_submitted", {
      distinctId: userId,
      subjectType: body.subjectType,
      rating: body.rating,
    });

    return c.json(created);
  })

  /* --------------------------------- privacy ------------------------------- */
  .get("/privacy/export", readRateLimit, async (c) => {
    const userId = requireUser(c.var.user);
    const dump = {
      exportedAt: new Date().toISOString(),
      profiles: await db
        .select()
        .from(datingProfiles)
        .where(eq(datingProfiles.userId, userId)),
      preferences: await db
        .select()
        .from(userPreferences)
        .where(eq(userPreferences.userId, userId)),
      boundaries: await db
        .select()
        .from(userBoundaries)
        .where(eq(userBoundaries.userId, userId)),
      voice: await db
        .select()
        .from(userVoiceProfiles)
        .where(eq(userVoiceProfiles.userId, userId)),
      matches: await db
        .select()
        .from(matches)
        .where(eq(matches.userId, userId)),
      conversations: await db
        .select()
        .from(conversations)
        .where(eq(conversations.userId, userId)),
      messages: await db
        .select()
        .from(messagesTable)
        .innerJoin(
          conversations,
          eq(messagesTable.conversationId, conversations.id),
        )
        .where(eq(conversations.userId, userId)),
      memories: await db
        .select()
        .from(matchMemories)
        .where(eq(matchMemories.userId, userId)),
      recommendations: await db
        .select()
        .from(aiRecommendations)
        .where(eq(aiRecommendations.userId, userId)),
      dates: await db
        .select()
        .from(datePlans)
        .where(eq(datePlans.userId, userId)),
      feedback: await db
        .select()
        .from(feedback)
        .where(eq(feedback.userId, userId)),
      actionLogs: await db
        .select()
        .from(actionLogs)
        .where(eq(actionLogs.userId, userId)),
      aiUsage: await db
        .select()
        .from(aiUsage)
        .where(eq(aiUsage.userId, userId)),
      telegramLinks: await db
        .select()
        .from(telegramLinks)
        .where(eq(telegramLinks.userId, userId)),
      automation: await db
        .select()
        .from(automationSettings)
        .where(eq(automationSettings.userId, userId)),
      automationPermissions: await db
        .select()
        .from(automationPermissions)
        .where(eq(automationPermissions.userId, userId)),
      automationRules: await db
        .select()
        .from(automationRules)
        .where(eq(automationRules.userId, userId)),
    };

    return c.json(dump);
  })

  .post(
    "/privacy/delete",
    validate(
      "json",
      z.object({
        confirm: z.literal("DELETE", { message: "Type DELETE to confirm." }),
      }),
    ),
    async (c) => {
      const userId = requireUser(c.var.user);
      // One transaction: a mid-sequence failure must not leave the account
      // half-wiped. FK cascades wipe matches → conversations/messages/
      // memories/dates.
      await db.transaction(async (tx) => {
        await tx.delete(matches).where(eq(matches.userId, userId));
        await tx
          .delete(aiRecommendations)
          .where(eq(aiRecommendations.userId, userId));
        await tx
          .delete(userBoundaries)
          .where(eq(userBoundaries.userId, userId));
        await tx
          .delete(userVoiceProfiles)
          .where(eq(userVoiceProfiles.userId, userId));
        await tx
          .delete(userPreferences)
          .where(eq(userPreferences.userId, userId));
        await tx
          .delete(datingProfiles)
          .where(eq(datingProfiles.userId, userId));
        await tx.delete(telegramLinks).where(eq(telegramLinks.userId, userId));
        await tx.delete(actionLogs).where(eq(actionLogs.userId, userId));
        await tx.delete(aiUsage).where(eq(aiUsage.userId, userId));
        await tx.delete(feedback).where(eq(feedback.userId, userId));
        await tx
          .delete(automationPermissions)
          .where(eq(automationPermissions.userId, userId));
        await tx
          .delete(automationRules)
          .where(eq(automationRules.userId, userId));
        await tx
          .delete(automationSettings)
          .where(eq(automationSettings.userId, userId));
      });

      return c.json({ ok: true, deletedAt: new Date().toISOString() });
    },
  )

  /* -------------------------------- telegram ------------------------------- */
  .post("/telegram/link", async (c) => {
    const userId = requireUser(c.var.user);
    const [existing] = await getTelegramLink(userId);

    if (existing?.status === "linked") {
      const result: {
        status: "linked" | "pending";
        username: string | null;
        linkCode: string | null;
      } = {
        status: "linked",
        username: existing.username ?? null,
        linkCode: null,
      };

      return c.json(result);
    }

    const linkCode = randomBytes(9).toString("base64url").toUpperCase();
    const codeExpiresAt = new Date(Date.now() + 15 * 60_000);

    if (existing) {
      await db
        .update(telegramLinks)
        .set({ linkCode, codeExpiresAt })
        .where(eq(telegramLinks.id, existing.id));
    } else {
      // Unique per user; a parallel link request must not 500.
      await db
        .insert(telegramLinks)
        .values({ userId, linkCode, codeExpiresAt, status: "pending" })
        .onConflictDoNothing({ target: telegramLinks.userId });
    }

    const result: {
      status: "linked" | "pending";
      username: string | null;
      linkCode: string | null;
    } = { status: "pending", username: null, linkCode };

    return c.json(result);
  })

  .get("/telegram/status", readRateLimit, async (c) => {
    const userId = requireUser(c.var.user);
    const [link] = await getTelegramLink(userId);
    const configured = Boolean(process.env.TELEGRAM_BOT_TOKEN);

    return c.json({
      configured,
      status: link?.status ?? "unlinked",
      linkCode: link?.status === "pending" ? link.linkCode : null,
      username: link?.username ?? null,
    });
  })

  .delete("/telegram/link", async (c) => {
    const userId = requireUser(c.var.user);
    await db.delete(telegramLinks).where(eq(telegramLinks.userId, userId));
    return c.json({ ok: true });
  });
