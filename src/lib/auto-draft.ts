import { draftFor, generateInsight } from "./ai";
import { dateReady } from "./learn";
import { storage } from "./storage";
import {
  composerValue,
  currentMatchName,
  tinderMatchId,
  typeIntoComposer,
} from "./tinder";

import type { Actions, Activity, Conversation } from "./storage";

const category = (c: Conversation) => c.triage?.category;

/** Known from tinder's list only: its history loads when the chat is opened. */
export const isStub = (c: Conversation) =>
  c.messages.length === 0 && Boolean(c.preview);

/** Which permission covers the next message in this thread (null: none due). */
export const actionFor = (c: Conversation): keyof Actions | null =>
  category(c) === "needs_reply"
    ? dateReady(c)
      ? "askOut"
      : "chat"
    : category(c) === "stale" && !c.followedUp
      ? "followUp"
      : null;

/** Threads SWAY should draft for: due, allowed (auto/ask), unflagged, not excluded. */
const needsDraft = (c: Conversation, actions: Actions) => {
  const action = actionFor(c);
  return (
    !isStub(c) &&
    !c.flags?.length &&
    !c.excluded &&
    !c.draft &&
    action !== null &&
    actions[action] !== "off"
  );
};

/** Per-match memory: profile a thread once it has enough to read. */
const needsInsight = (c: Conversation) =>
  !c.insight &&
  !c.flags?.length &&
  c.messages.filter((m) => m.role === "them").length >= 3;

/**
 * One drafting pass (tinder pages, every 20s, visible tab, not paused):
 * learns about matches, then drafts every thread whose action is allowed.
 */
export const autoDraftTick = async () => {
  const [{ paused }, { actions }] = await Promise.all([
    storage.getAutomation(),
    storage.getSettings(),
  ]);

  if (paused || document.hidden) {
    return;
  }

  const conversations = await storage.getConversations();

  for (const c of conversations.filter(needsInsight).slice(0, 2)) {
    const insight = await generateInsight(c);
    if (!insight) return; // no AI — try again next tick
    await storage.updateConversation(c.matchId, (x) => ({ ...x, insight }));
  }

  for (const c of (await storage.getConversations()).filter((x) =>
    needsDraft(x, actions),
  )) {
    const { text, kind } = await draftFor(
      c,
      actionFor(c) === "askOut" ? "date" : "auto",
    );
    if (!text) return;
    await storage.setDraft(c.matchId, text, c.messages.length, kind);
  }
};

const SEND_GAP = 10 * 60_000;

/** Safety net: at most one SWAY send per chat every 10 minutes, whatever asked. */
export const sentRecently = (
  activity: Activity[],
  name: string,
  now = Date.now(),
) =>
  activity.some(
    (a) =>
      a.name === name &&
      (a.kind === "sent" || a.kind === "followUp" || a.kind === "invite") &&
      now - a.at < SEND_GAP,
  );

/** A panel Send older than this is dropped, never sent late. */
const OUTBOX_TTL = 60_000;

/**
 * Sends into the open thread. Either the user tapped Send in the panel
 * (outbox, always allowed), or the draft's action is set to auto (their
 * turn, or one follow-up on a quiet thread, not paused). Always: the
 * thread is unflagged, the header matches the URL, the user isn't typing.
 */
export const sendTick = async (doc: Document) => {
  const matchId = tinderMatchId(location.href);

  if (!matchId || composerValue(doc) !== "") {
    return; // no composer, or the user is typing — never overwrite them
  }

  const [conversations, settings, automation, outbox, activity] =
    await Promise.all([
      storage.getConversations(),
      storage.getSettings(),
      storage.getAutomation(),
      storage.getOutbox(),
      storage.getActivity(),
    ]);
  const c = conversations.find((x) => x.matchId === matchId);
  const action = c ? actionFor(c) : null;
  const followUp = action === "followUp";
  const asked =
    outbox?.matchId === matchId && Date.now() - outbox.at < OUTBOX_TTL
      ? outbox.text
      : null;
  // A date draft needs askOut permission, whatever made it.
  const allowed = c?.draft?.kind === "date" ? "askOut" : action;
  const auto =
    allowed &&
    settings.actions[allowed] === "auto" &&
    !automation.paused &&
    !c?.excluded
      ? c?.draft?.text
      : null;
  const text = asked ?? auto;

  if (
    !c ||
    !text ||
    c.flags?.length ||
    sentRecently(activity, c.name) ||
    // SPA navigation: the URL can switch before the DOM — the header must match too.
    c.name !== currentMatchName(doc)
  ) {
    return;
  }

  if (asked) await storage.setOutbox(null); // one try: never resend on a later tick

  // No draft clear: the next sync sees the sent message and drops it.
  if (!typeIntoComposer(doc, text, true)) return;
  // Tinder empties its composer once a message is sent; only then log it.
  await new Promise((r) => setTimeout(r, 1500));
  if (composerValue(doc) === "")
    await storage.markSent(c, followUp, asked ? "panel" : "auto");
  else console.warn("[sway] send not confirmed by tinder");
};
