import { draftFor } from "./ai";
import { storage } from "./storage";
import {
  composerValue,
  currentMatchName,
  tinderMatchId,
  typeIntoComposer,
} from "./tinder";

import type { Conversation } from "./storage";

/** Threads that should get a draft: their turn, unflagged, no draft yet. */
export const needsDraft = (c: Conversation) =>
  !c.flags?.length && !c.draft && c.triage?.category === "needs_reply";

/**
 * One auto-draft pass (runs on tinder pages every 20s): drafts every
 * thread that needs a reply with the AI chain. Skipped while paused.
 */
export const autoDraftTick = async () => {
  const { paused } = await storage.getAutomation();

  if (paused || document.hidden) {
    return;
  }

  for (const conversation of (await storage.getConversations()).filter(
    needsDraft,
  )) {
    const text = await draftFor(conversation);

    if (!text) {
      return; // no AI provider answered — try again next tick
    }

    await storage.setDraft(
      conversation.matchId,
      text,
      conversation.messages.length,
    );
  }
};

/**
 * Auto-send (off by default): sends the open thread's draft only when
 * auto-send is on, nothing is paused, the thread is still unflagged and
 * waiting on the user, and the user isn't typing in the composer.
 */
export const autoSendTick = async (doc: Document) => {
  const matchId = tinderMatchId(location.href);

  if (!matchId || composerValue(doc) === null || composerValue(doc)) {
    return; // no composer, or the user is typing — never overwrite them
  }

  const [conversations, settings, automation] = await Promise.all([
    storage.getConversations(),
    storage.getSettings(),
    storage.getAutomation(),
  ]);
  const conversation = conversations.find((c) => c.matchId === matchId);

  if (
    !settings.autoSend ||
    automation.paused ||
    !conversation?.draft ||
    conversation.flags?.length ||
    conversation.messages.at(-1)?.role === "me" ||
    // SPA navigation: the URL can switch before the DOM — the header must match too.
    conversation.name !== currentMatchName(doc) ||
    tinderMatchId(location.href) !== matchId ||
    composerValue(doc) !== ""
  ) {
    return;
  }

  // No draft clear here: the next sync sees the sent message and drops it.
  // If Enter didn't send, the text stays in the composer and blocks a retype.
  typeIntoComposer(doc, conversation.draft.text, true);
};
