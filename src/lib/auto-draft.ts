import { draftFor, generateInsight } from "./ai";
import { storage } from "./storage";
import {
  composerValue,
  currentMatchName,
  tinderMatchId,
  typeIntoComposer,
} from "./tinder";

import type { Conversation } from "./storage";

const category = (c: Conversation) => c.triage?.category;

/**
 * Threads that should get a draft: unflagged, not excluded, no draft yet,
 * and either their turn or gone quiet (one follow-up per quiet spell).
 */
export const needsDraft = (c: Conversation) =>
  !c.flags?.length &&
  !c.excluded &&
  !c.draft &&
  (category(c) === "needs_reply" || (category(c) === "stale" && !c.followedUp));

/** Per-match memory: profile a thread once it has enough to read. */
const needsInsight = (c: Conversation) =>
  !c.insight &&
  !c.flags?.length &&
  c.messages.filter((m) => m.role === "them").length >= 3;

/**
 * One autopilot pass (tinder pages, every 20s, visible tab, not paused):
 * learns about matches, then drafts every thread that needs a message.
 */
export const autoDraftTick = async () => {
  const { paused } = await storage.getAutomation();

  if (paused || document.hidden) {
    return;
  }

  const conversations = await storage.getConversations();

  for (const c of conversations.filter(needsInsight).slice(0, 2)) {
    const insight = await generateInsight(c);
    if (!insight) return; // no AI — try again next tick
    await storage.updateConversation(c.matchId, (x) => ({ ...x, insight }));
  }

  for (const c of (await storage.getConversations()).filter(needsDraft)) {
    const { text, kind } = await draftFor(c);
    if (!text) return;
    await storage.setDraft(c.matchId, text, c.messages.length, kind);
  }
};

/**
 * Auto-send (off by default): sends the open thread's draft only when
 * auto-send is on, nothing is paused, the thread is unflagged and not
 * excluded, it's the user's turn (or one follow-up on a quiet thread),
 * the header matches the URL, and the user isn't typing.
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
  const c = conversations.find((x) => x.matchId === matchId);
  const followUp = c ? category(c) === "stale" && !c.followedUp : false;

  if (
    !settings.autoSend ||
    automation.paused ||
    !c?.draft ||
    c.flags?.length ||
    c.excluded ||
    (c.messages.at(-1)?.role === "me" && !followUp) ||
    // SPA navigation: the URL can switch before the DOM — the header must match too.
    c.name !== currentMatchName(doc) ||
    tinderMatchId(location.href) !== matchId ||
    composerValue(doc) !== ""
  ) {
    return;
  }

  // No draft clear: the next sync sees the sent message and drops it. If
  // Enter didn't send, the text stays in the composer and blocks a retype.
  if (typeIntoComposer(doc, c.draft.text, true)) {
    await storage.markDraftUsed(matchId);
    if (followUp)
      await storage.updateConversation(matchId, (x) => ({
        ...x,
        followedUp: true,
      }));
  }
};
