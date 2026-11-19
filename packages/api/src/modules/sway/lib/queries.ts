import { and, asc, desc, eq, gt, inArray, isNull, or } from "@workspace/db";
import {
  aiRecommendations,
  conversations,
  datePlans,
  matchMemories,
  matches,
  messages,
  telegramLinks,
  userBoundaries,
  userPreferences,
  userVoiceProfiles,
} from "@workspace/db/schema";
import { db } from "@workspace/db/server";

/** Every query is scoped by userId — the single row-isolation guarantee. */

export const getPreferences = (userId: string) =>
  db
    .select()
    .from(userPreferences)
    .where(eq(userPreferences.userId, userId))
    .limit(1);

export const getVoiceProfile = (userId: string) =>
  db
    .select()
    .from(userVoiceProfiles)
    .where(eq(userVoiceProfiles.userId, userId))
    .limit(1);

export const getBoundaries = (userId: string) =>
  db
    .select()
    .from(userBoundaries)
    .where(eq(userBoundaries.userId, userId))
    .orderBy(asc(userBoundaries.createdAt));

export const getMatches = (
  userId: string,
  statuses?: Array<"saved" | "skipped" | "archived" | "dating">,
) =>
  db
    .select()
    .from(matches)
    .where(
      statuses?.length
        ? and(eq(matches.userId, userId), inArray(matches.status, statuses))
        : eq(matches.userId, userId),
    )
    .orderBy(desc(matches.updatedAt));

export const getMatch = ({ id, userId }: { id: string; userId: string }) =>
  db
    .select()
    .from(matches)
    .where(and(eq(matches.id, id), eq(matches.userId, userId)))
    .limit(1);

export const getConversations = (userId: string) =>
  db
    .select({
      id: conversations.id,
      matchId: conversations.matchId,
      status: conversations.status,
      summary: conversations.summary,
      lastMessageAt: conversations.lastMessageAt,
      matchName: matches.displayName,
      matchPhoto: matches.photos,
      sharedInterests: matches.sharedInterests,
    })
    .from(conversations)
    .innerJoin(matches, eq(conversations.matchId, matches.id))
    .where(eq(conversations.userId, userId))
    .orderBy(desc(conversations.lastMessageAt), desc(conversations.updatedAt));

export const getConversation = ({
  id,
  userId,
}: {
  id: string;
  userId: string;
}) =>
  db
    .select()
    .from(conversations)
    .where(and(eq(conversations.id, id), eq(conversations.userId, userId)))
    .limit(1);

export const getMessages = (conversationId: string) =>
  db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(asc(messages.sentAt));

export const getMemories = ({
  userId,
  matchId,
}: {
  userId: string;
  matchId?: string;
}) =>
  db
    .select()
    .from(matchMemories)
    .where(
      matchId
        ? and(
            eq(matchMemories.userId, userId),
            eq(matchMemories.matchId, matchId),
          )
        : eq(matchMemories.userId, userId),
    )
    .orderBy(desc(matchMemories.pinned), desc(matchMemories.updatedAt));

export const getRecommendations = (userId: string) =>
  db
    .select({
      id: aiRecommendations.id,
      type: aiRecommendations.type,
      action: aiRecommendations.action,
      why: aiRecommendations.why,
      draft: aiRecommendations.draft,
      status: aiRecommendations.status,
      engine: aiRecommendations.engine,
      snoozedUntil: aiRecommendations.snoozedUntil,
      createdAt: aiRecommendations.createdAt,
      matchId: aiRecommendations.matchId,
      matchName: matches.displayName,
    })
    .from(aiRecommendations)
    .leftJoin(matches, eq(aiRecommendations.matchId, matches.id))
    .where(
      or(
        and(
          eq(aiRecommendations.userId, userId),
          eq(aiRecommendations.status, "pending"),
        ),
        and(
          eq(aiRecommendations.userId, userId),
          eq(aiRecommendations.status, "snoozed"),
          // Expired snoozes are not actionable (the decision endpoint 404s
          // them) — hide them; refresh regenerates a fresh NBA for the match.
          gt(aiRecommendations.snoozedUntil, new Date()),
        ),
      ),
    )
    .orderBy(desc(aiRecommendations.createdAt));

export const getDatePlans = (userId: string) =>
  db
    .select({
      id: datePlans.id,
      activity: datePlans.activity,
      status: datePlans.status,
      plannedFor: datePlans.plannedFor,
      location: datePlans.location,
      invitationDraft: datePlans.invitationDraft,
      proposedAt: datePlans.proposedAt,
      matchId: datePlans.matchId,
      matchName: matches.displayName,
      matchPhoto: matches.photos,
    })
    .from(datePlans)
    .innerJoin(matches, eq(datePlans.matchId, matches.id))
    .where(eq(datePlans.userId, userId))
    .orderBy(desc(datePlans.proposedAt));

export const getActiveDatePlans = (userId: string) =>
  db
    .select({
      id: datePlans.id,
      activity: datePlans.activity,
      status: datePlans.status,
      plannedFor: datePlans.plannedFor,
      location: datePlans.location,
      matchId: datePlans.matchId,
      matchName: matches.displayName,
    })
    .from(datePlans)
    .innerJoin(matches, eq(datePlans.matchId, matches.id))
    .where(
      and(
        eq(datePlans.userId, userId),
        inArray(datePlans.status, ["proposed", "accepted", "confirmed"]),
      ),
    )
    .orderBy(asc(datePlans.plannedFor));

export const getTelegramLink = (userId: string) =>
  db
    .select()
    .from(telegramLinks)
    .where(eq(telegramLinks.userId, userId))
    .limit(1);

export const getTelegramLinkByCode = (code: string) =>
  db
    .select()
    .from(telegramLinks)
    .where(
      and(
        eq(telegramLinks.linkCode, code),
        isNull(telegramLinks.chatId),
        gt(telegramLinks.codeExpiresAt, new Date()),
      ),
    )
    .limit(1);
