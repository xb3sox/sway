import { useQueryClient } from "@tanstack/react-query";

import { handle } from "@workspace/api/utils";
import { getSwayApiClient, invalidateSway, swayQueries } from "@workspace/sway";

import type { PageExtraction } from "~/lib/messaging";

export interface ImportResult {
  matchName: string;
  /** Messages newly written to SWAY. */
  created: number;
  /** True when the batch stopped early (e.g. rate limit) — the 15s
   * refresh or a manual resync continues where this left off. */
  partial: boolean;
}

/**
 * Idempotently imports an extraction from a dating site page: find-or-create
 * the match, reuse the existing conversation (the create endpoint is
 * idempotent), and append only messages SWAY has not seen yet (role+content
 * dedupe). Everything flows through the same API the manual flows use, so
 * rate limits and validation apply identically.
 */
export const importPageExtraction = async (
  queryClient: ReturnType<typeof useQueryClient>,
  extraction: PageExtraction,
): Promise<ImportResult> => {
  const matchName = extraction.matchName?.trim() ?? "";

  if (
    extraction.pageType !== "conversation" ||
    matchName.length === 0 ||
    extraction.messages.length === 0
  ) {
    return { matchName, created: 0, partial: false };
  }

  const client = getSwayApiClient();
  const matches = await queryClient.fetchQuery(swayQueries.matches.list());
  const needle = matchName.toLowerCase();
  let match = matches.find(
    (candidate) => candidate.displayName.trim().toLowerCase() === needle,
  );

  if (!match) {
    const created = await handle(client.sway.matches.$post)({
      json: {
        displayName: matchName,
        platform: "tinder",
        bio: extraction.bio ?? "",
        interests: [],
        userInterests: [],
      },
    });

    if (!created.match) {
      throw new Error("Match creation returned no match.");
    }

    match = created.match;
  }

  const detail = await queryClient.fetchQuery(
    swayQueries.matches.get(match.id),
  );
  let conversationId = detail.conversationId;

  if (!conversationId) {
    const conversation = await handle(
      client.sway.matches[":id"].conversation.$post,
    )({ param: { id: match.id } });
    conversationId = conversation.id;
  }

  const existing = await queryClient.fetchQuery(
    swayQueries.conversations.get(conversationId),
  );
  const seen = new Set(
    existing.messages.map((message) => `${message.role}:${message.content}`),
  );

  let created = 0;
  let partial = false;
  for (const message of extraction.messages) {
    const key = `${message.role}:${message.content}`;
    if (seen.has(key)) {
      continue;
    }

    try {
      await handle(client.sway.conversations[":id"].messages.$post)({
        param: { id: conversationId },
        json: {
          role: message.role,
          content: message.content,
          // Keep original chronology across sessions.
          ...(message.sentAt ? { sentAt: message.sentAt } : {}),
        },
      });
    } catch (error) {
      // Rate limits and transient failures stop the batch; what was
      // written stays, and the next sync continues from the same point.
      if (created > 0) {
        partial = true;
        break;
      }
      throw error;
    }
    seen.add(key);
    created += 1;
  }

  invalidateSway(queryClient);

  return { matchName, created, partial };
};
