import { detectFlags, triageConversation } from "./analyze";
import { storage } from "./storage";
import { currentMatchName, extractThread, tinderMatchId } from "./tinder";

import type { Conversation, Triage } from "./storage";

export interface SyncResult {
  matchId: string;
  name: string;
  imported: number;
}

/**
 * Syncs the currently open tinder thread into local storage: upserts the
 * match + conversation, detects scam markers on their messages, and
 * recomputes triage.
 */
export const syncOpenThread = async (
  doc: Document,
  url: string,
): Promise<SyncResult | null> => {
  const matchId = tinderMatchId(url);
  const name = currentMatchName(doc);

  if (!matchId || !name) {
    return null;
  }

  const messages = extractThread(doc);
  const [matches, conversations] = await Promise.all([
    storage.getMatches(),
    storage.getConversations(),
  ]);

  if (!matches.some((m) => m.id === matchId)) {
    await storage.setMatches([
      ...matches,
      { id: matchId, name, platform: "tinder", lastSyncedAt: Date.now() },
    ]);
  }

  const existing = conversations.find((c) => c.matchId === matchId);
  const known = new Set(
    (existing?.messages ?? []).map((m) => `${m.role}:${m.content}`),
  );

  const merged = [
    ...(existing?.messages ?? []),
    ...messages.filter((m) => !known.has(`${m.role}:${m.content}`)),
  ];

  const conversation = withTriage({
    matchId,
    name,
    messages: merged,
    updatedAt: Date.now(),
    flags: existing?.flags,
  });

  await storage.setConversations([
    ...conversations.filter((c) => c.matchId !== matchId),
    conversation,
  ]);

  return {
    matchId,
    name,
    imported: merged.length - (existing?.messages.length ?? 0),
  };
};

/** Recomputes triage + flags for a conversation (deterministic, local). */
export const withTriage = (
  conversation: Omit<Conversation, "triage">,
): Conversation => {
  const flags = detectFlags(
    conversation.messages
      .filter((m) => m.role === "them")
      .map((m) => m.content)
      .join("\n"),
  );

  const triage: Triage = triageConversation(conversation, flags);

  return {
    ...conversation,
    triage,
    flags: flags.length > 0 ? flags : undefined,
  };
};
