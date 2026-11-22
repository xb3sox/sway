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
const needsDraft = (c: Conversation) =>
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
 * One drafting pass (tinder pages, every 20s, visible tab, not paused,
 * copilot/autopilot): learns about matches, then drafts every thread
 * that needs a message.
 */
export const autoDraftTick = async () => {
  const [{ paused }, { mode }] = await Promise.all([
    storage.getAutomation(),
    storage.getSettings(),
  ]);

  if (paused || mode === "manual" || document.hidden) {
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

/** A panel Send older than this is dropped, never sent late. */
const OUTBOX_TTL = 60_000;

/**
 * Sends into the open thread. Either the user tapped Send in the panel
 * (outbox, any mode), or autopilot sends the draft on its own (their
 * turn, or one follow-up on a quiet thread, not paused). Always: the
 * thread is unflagged, the header matches the URL, the user isn't typing.
 */
export const sendTick = async (doc: Document) => {
  const matchId = tinderMatchId(location.href);

  if (!matchId || composerValue(doc) !== "") {
    return; // no composer, or the user is typing — never overwrite them
  }

  const [conversations, settings, automation, outbox] = await Promise.all([
    storage.getConversations(),
    storage.getSettings(),
    storage.getAutomation(),
    storage.getOutbox(),
  ]);
  const c = conversations.find((x) => x.matchId === matchId);
  const followUp = c ? category(c) === "stale" && !c.followedUp : false;
  const asked =
    outbox?.matchId === matchId && Date.now() - outbox.at < OUTBOX_TTL
      ? outbox.text
      : null;
  const auto =
    settings.mode === "autopilot" &&
    !automation.paused &&
    !c?.excluded &&
    (c?.messages.at(-1)?.role !== "me" || followUp)
      ? c?.draft?.text
      : null;
  const text = asked ?? auto;

  if (
    !c ||
    !text ||
    c.flags?.length ||
    // SPA navigation: the URL can switch before the DOM — the header must match too.
    c.name !== currentMatchName(doc)
  ) {
    return;
  }

  if (asked) await storage.setOutbox(null); // one try: never resend on a later tick

  // No draft clear: the next sync sees the sent message and drops it.
  if (typeIntoComposer(doc, text, true)) {
    await storage.markDraftUsed(matchId);
    if (followUp)
      await storage.updateConversation(matchId, (x) => ({
        ...x,
        followedUp: true,
      }));
  }
};
