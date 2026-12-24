import { draftFor, generateInsight } from "./ai";
import { isPlaceholder } from "./analyze";
import { bestWay } from "./ask";
import { dateReady } from "./learn";
import { clearedKey, planInChat } from "./meetup";
import { BUSY_MS, autoTriedBefore, awaitingDelivery, outboxOp } from "./outbox";
import { activePlatform } from "./platforms";
import { isSameText } from "./reply-box";
import { isAllOff, storage } from "./storage";

import type {
  Actions,
  Activity,
  ActivityKind,
  AutoHold,
  AutoTo,
  Conversation,
  Outbox,
  Settings,
} from "./storage";

/** The site of the page this runs on (the default one off-site). */
const site = () => activePlatform(location.href);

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

/** Matched, nothing said yet on either side: an opener is due. */
export const isNewMatch = (c: Conversation) =>
  c.messages.length === 0 && !c.preview;

/** Autopilot may message this chat, given who the user said it should. */
export const autoTargets = (c: Conversation, autoTo: AutoTo) =>
  autoTo === "both" || (autoTo === "new") === isNewMatch(c);

/** After an unusable answer, the same chat waits this long for another try. */
const RETRY_DRAFT_MS = 60 * 60_000;

const gaveUp = ({ noDraft, messages }: Conversation) =>
  noDraft !== undefined &&
  noDraft.chat === clearedKey({ messages }, "") &&
  Date.now() - noDraft.at < RETRY_DRAFT_MS;

/** Threads YOVLO should draft for: due, allowed (auto/ask), unflagged, not excluded. */
const needsDraft = (c: Conversation, actions: Actions) => {
  const action = actionFor(c);
  return (
    !isStub(c) &&
    !c.flags?.length &&
    !c.excluded &&
    !c.draft &&
    !gaveUp(c) &&
    action !== null &&
    actions[action] !== "off"
  );
};

/** Notes are refreshed once the chat grew by this many messages. */
const REFRESH_AFTER = 6;

/** Per-match memory: notes from their first message, refreshed as it grows. */
export const needsInsight = (c: Conversation) =>
  !c.flags?.length &&
  c.messages.some((m) => m.role === "them") &&
  (!c.insight ||
    c.messages.length - (c.insight.messages ?? 0) >= REFRESH_AFTER);

/** The settings while YOVLO may work by itself; null when paused, hidden or all off. */
const settingsToRun = async () => {
  const [{ paused }, settings] = await Promise.all([
    storage.getAutomation(),
    storage.getSettings(),
  ]);
  return paused || document.hidden || isAllOff(settings.actions)
    ? null
    : settings;
};

/**
 * One drafting pass (tinder pages, every 20s, visible tab, not paused):
 * learns about matches, then drafts every thread whose action is allowed.
 * Asked again before each AI call: Pause or Off stops a pass midway.
 */
export const autoDraftTick = async () => {
  const start = await settingsToRun();
  if (!start) return;
  const conversations = await storage.getConversations();

  for (const c of conversations.filter(needsInsight).slice(0, 2)) {
    if (!(await settingsToRun())) return;
    const result = await generateInsight(c, true);
    if ("error" in result) {
      if (result.error === "noAi") return; // try again next tick
      continue;
    }
    await storage.updateConversation(c.matchId, (x) => ({
      ...x,
      insight: result.insight,
    }));
  }

  const fresh = await storage.getConversations();
  for (const c of fresh.filter((x) => needsDraft(x, start.actions))) {
    const settings = await settingsToRun();
    if (!settings) return;
    if (!needsDraft(c, settings.actions)) continue; // turned off meanwhile
    // Asking out: the way that suits this match (their hints, what worked).
    const action = actionFor(c);
    const { actions } = settings;
    const { text, kind, noMeeting, answered, error } = await draftFor(
      c,
      action === "askOut" ? bestWay(c, fresh, settings.askWay).way : "auto",
      undefined,
      false,
      undefined,
      // Autopilot may send this one, but not a meeting: the model labels it.
      action !== null &&
        actions[action] === "auto" &&
        actions.askOut !== "auto",
      true,
    );
    if (!text) {
      // No AI, no key or out of quota: no other chat would get one either.
      if (error !== "unusable" || !answered) return;
      // Only this answer was no use: leave the chat a while, do the others.
      const noDraft = { chat: clearedKey(c, ""), at: Date.now() };
      await storage.updateConversation(c.matchId, (x) => ({ ...x, noDraft }));
      continue;
    }
    await storage.setDraft(
      c.matchId,
      text,
      c.messages.length,
      kind,
      undefined,
      noMeeting ? clearedKey(c, text) : undefined,
    );
  }
};

const SEND_GAP = 10 * 60_000;

/** The activity kinds that put a message in the chat. */
const SENDS: ReadonlySet<ActivityKind> = new Set<ActivityKind>([
  "sent",
  "followUp",
  "invite",
]);

/** Logged for this chat. Entries from before ids were kept go by name. */
const isAbout = (a: Activity, c: Pick<Conversation, "matchId" | "name">) =>
  a.matchId ? a.matchId === c.matchId : a.name === c.name;

/** Safety net: at most one YOVLO send per chat every 10 minutes, whatever asked. */
export const sentRecently = (
  activity: Activity[],
  c: Pick<Conversation, "matchId" | "name">,
  now = Date.now(),
) =>
  activity.some(
    (a) => isAbout(a, c) && SENDS.has(a.kind) && now - a.at < SEND_GAP,
  );

export { autoTriedBefore };
export { withTried, withoutTried } from "./outbox";

/** This tab (page load): names whose Autopilot claim is whose. */
const TAB = crypto.randomUUID();

/** Autopilot shows each send in the panel this long before typing it. */
export const AUTO_HOLD_MS = 10_000;

/**
 * A window this old ran out unseen (another chat, a hidden tab, a Pause):
 * it starts over, so nothing is typed without a fresh look. The grace covers
 * a couple of 1.5s send ticks.
 */
const HOLD_STALE_MS = AUTO_HOLD_MS + 3_000;

const holdLive = (hold: AutoHold, now: number) =>
  now >= hold.at && now - hold.at < HOLD_STALE_MS;

/** Autopilot's next step for `text` in this chat: open the window, wait, or send. */
export const holdPhase = (
  hold: AutoHold | null,
  matchId: string,
  text: string,
  now = Date.now(),
  tab?: string,
): "start" | "wait" | "go" => {
  if (hold?.matchId !== matchId || hold.text !== text || !holdLive(hold, now))
    return "start";
  // Another tab opened this window: it sends (or drops) it, this one waits.
  if (!ownHold(hold, tab)) return "wait";
  return now - hold.at >= AUTO_HOLD_MS ? "go" : "wait";
};

/** The window was opened by `tab` (or by a tab before windows had owners). */
const ownHold = (hold: AutoHold, tab?: string) =>
  hold.tab === undefined || tab === undefined || hold.tab === tab;

/**
 * This chat's window outlived autopilot wanting its text (Pause, a hidden
 * tab, a setting): it closes, so a later try opens a fresh one. Only its own
 * tab closes it: another (hidden) tab on this chat, or one that sees the
 * text already claimed, leaves it be (Pause closes it in the background).
 */
export const holdDropped = (
  hold: AutoHold | null,
  matchId: string,
  auto: string | null,
  tab?: string,
) => hold?.matchId === matchId && hold.text !== auto && ownHold(hold, tab);

/** Whole seconds left in the window (0: sending now), or null with none open. */
export const holdLeft = (hold: AutoHold | null, now = Date.now()) =>
  hold && holdLive(hold, now)
    ? Math.max(0, Math.ceil((AUTO_HOLD_MS - (now - hold.at)) / 1000))
    : null;

/** A panel Send older than this is dropped, never sent late. */
const OUTBOX_TTL = BUSY_MS;

/**
 * Whether a panel Send already shows in the thread. One that was typed can
 * land late, so it is looked for until it is resolved, not just for a minute.
 */
export const hasLanded = (
  outbox: Outbox,
  thread: Conversation["messages"],
  now = Date.now(),
) =>
  !outbox.failed &&
  (awaitingDelivery(outbox) || now - outbox.at < OUTBOX_TTL) &&
  thread.slice(-3).some((m) => m.role === "me" && m.content === outbox.text);

/** unsure: submitted but never seen in the thread, so it may have landed. */
export type SendStatus = "sending" | "sent" | "unsure" | "failed" | null;

/** What the panel shows after Send, derived from the outbox + activity log. */
export const sendStatus = (
  outbox: Outbox | null,
  activity: Activity[],
  c: Pick<Conversation, "matchId" | "name">,
  now = Date.now(),
): SendStatus => {
  if (
    outbox?.matchId === c.matchId &&
    (awaitingDelivery(outbox) || now - outbox.at < SEND_GAP)
  ) {
    if (outbox.failed) return "failed";
    if (now - outbox.at < OUTBOX_TTL) return "sending";
    return outbox.tried ? "unsure" : "failed";
  }
  return activity.some(
    (a) => isAbout(a, c) && a.via === "panel" && now - a.at < 2 * 60_000,
  )
    ? "sent"
    : null;
};

/** How a message box is marked: only "draft" is not sent yet. */
export type BoxState = "empty" | "draft" | "sending" | "sent" | "unsure";

/**
 * Whether the words in a message box are a draft, or already on their way,
 * out, or maybe out. It goes by the text: other words are a new draft. A send
 * that surely failed is a draft again. "Sent" holds until the thread shows
 * the message, however long Tinder stays closed.
 */
export const boxState = (
  text: string,
  c: Pick<Conversation, "matchId" | "name" | "draft" | "manual" | "autoTried">,
  outbox: Outbox | null,
  activity: Activity[],
  /** What this box handed over by Send, if the panel still knows. */
  sent?: { text: string; at?: number },
  now = Date.now(),
): BoxState => {
  if (!text.trim()) return "empty";
  if (outbox?.matchId === c.matchId && isSameText(outbox.text, text)) {
    const status = sendStatus(outbox, [], c, now);
    return status === "sending" || status === "unsure" ? status : "draft";
  }
  const isIn = (texts?: string[]) =>
    texts?.some((x) => isSameText(x, text)) ?? false;
  const { draft } = c;
  const isDraft = draft !== undefined && isSameText(draft.text, text);
  const isSent = activity.some((a) => {
    if (!isAbout(a, c) || !SENDS.has(a.kind)) return false;
    if (a.via === "auto")
      return isDraft && a.at >= draft.at && isIn(c.autoTried);
    if (sent?.at !== undefined && isSameText(sent.text, text))
      return a.at >= sent.at;
    // The panel was closed since: the log says a draft went out as written.
    return (
      isDraft &&
      a.at >= draft.at &&
      a.as !== "edited" &&
      a.as !== "own" &&
      isIn(c.manual)
    );
  });
  return isSent ? "sent" : "draft";
};

/**
 * Sends into the open thread. Either the user tapped Send in the panel
 * (outbox, allowed unless paused), or the draft's action is set to auto (their
 * turn, or one follow-up on a quiet thread, not paused). Always: the
 * thread is unflagged, the header matches the URL, the user isn't typing.
 */
let sending = false;

/** One send at a time in this tab, however many loops or messages ask. */
export const sendTick = async (doc: Document) => {
  if (sending) return;
  sending = true;
  try {
    await sendOnce(doc);
  } finally {
    sending = false;
  }
};

/** The page's last message is still the one this chat's draft was made for. */
const endsAsRead = (doc: Document, c: Conversation) => {
  const shown = site().extractThread(doc).at(-1);
  const read = c.messages.at(-1);
  return shown?.role === read?.role && shown?.content === read?.content;
};

const sendOnce = async (doc: Document) => {
  const matchId = site().matchId(location.href);

  if (!matchId || site().composerValue(doc) !== "") {
    return; // no composer, or the user is typing — never overwrite them
  }

  const [conversations, settings, automation, outbox, activity, openHold] =
    await Promise.all([
      storage.getConversations(),
      storage.getSettings(),
      storage.getAutomation(),
      storage.getOutbox(),
      storage.getActivity(),
      storage.getAutoHold(),
    ]);
  const c = conversations.find((x) => x.matchId === matchId);
  // A panel send for this chat (tried or not) whose text already shows in
  // the thread landed: mark it sent, never type it again.
  if (
    c &&
    outbox?.matchId === matchId &&
    hasLanded(outbox, site().extractThread(doc))
  ) {
    // Counted as a send only if this attempt was typed: an untried one may
    // just match an older message with the same text.
    await storage.markSent(
      c,
      false,
      "panel",
      outbox.tried ? outbox.as : undefined,
      outbox.tried ? outbox.plan : undefined,
    );
    await outboxOp({ kind: "replace", ref: outbox, next: null });
    return;
  }
  const action = c ? actionFor(c) : null;
  const followUp = action === "followUp";
  const asked =
    outbox?.matchId === matchId &&
    !outbox.failed &&
    !outbox.tried &&
    Date.now() - outbox.at < OUTBOX_TTL
      ? outbox.text
      : null;
  // Autopilot acts only in a visible tab; the user's own Send still goes.
  const draft = c ? autoText(c, settings, automation.paused, doc.hidden) : null;
  // A panel Send that ended "not sent" (Pause, or Tinder refused it) stays
  // the user's Try again: autopilot never sends that text in its place.
  const notSent =
    outbox?.matchId === matchId && outbox.failed ? outbox.text : null;
  const auto =
    c &&
    draft &&
    !(outbox?.matchId === matchId && awaitingDelivery(outbox)) &&
    draft !== notSent &&
    !autoTriedBefore(c, draft)
      ? draft
      : null;
  // Autopilot no longer sends this chat's held text now (Pause, hidden tab,
  // a flag, a setting): its window closes, never resumed with time used up.
  const autoNow =
    c &&
    auto &&
    !c.flags?.length &&
    !sentRecently(activity, c) &&
    c.name === site().currentMatchName(doc) &&
    endsAsRead(doc, c)
      ? auto
      : null;
  if (!asked && holdDropped(openHold, matchId, autoNow, TAB))
    await storage.setAutoHold(null);
  // Pause everything means no messages. Nothing is written from this
  // snapshot (a Resume and a new Send may already have landed): a Send queued
  // before the Pause already reads "not sent", and the serialized claim below
  // decides for anything newer.
  if (outbox && asked && automation.paused) return;

  const text = asked ?? auto;

  if (
    !c ||
    !text ||
    (!asked && !endsAsRead(doc, c)) ||
    c.flags?.length ||
    sentRecently(activity, c) ||
    // SPA navigation: the URL can switch before the DOM — the header must match too.
    c.name !== site().currentMatchName(doc)
  ) {
    return;
  }

  // One try: mark it before typing, so no later tick can send it twice.
  if (asked && outbox) {
    // Writes back only while the slot still holds this Send (checked and
    // written in one step by the background), so a stale attempt never
    // replaces a newer one.
    const putIfOurs = (next: Outbox) =>
      outboxOp({ kind: "replace", ref: outbox, next });
    // Claimed in one step: still this Send, still queued, not cancelled by a
    // Pause. A newer Send or a Pause wins.
    if (!(await outboxOp({ kind: "claim", ref: outbox }))) return;
    const claimed = { ...outbox, tried: true };
    // Read after the claim: a Pause any time before this point (typing
    // hasn't started) still cancels it.
    const { paused, pausedAt } = await storage.getAutomation();
    if (paused || (pausedAt ?? 0) >= outbox.at) {
      await putIfOurs({ ...claimed, failed: true }); // nothing typed
      return;
    }
    if (
      site().matchId(location.href) !== matchId ||
      c.name !== site().currentMatchName(doc) ||
      site().composerValue(doc) !== ""
    ) {
      await putIfOurs(outbox); // nothing typed: a later tick tries
      return;
    }
    // Past its deadline while this ran: the panel already shows "not sent"
    // with Try again, so this attempt must not type it.
    if (Date.now() - outbox.at >= OUTBOX_TTL) {
      await putIfOurs({ ...claimed, failed: true });
      return;
    }
  }
  // Autopilot: same text, same chat, once ever — claimed before typing in
  // one step by the background, so of two tabs on this chat only one types.
  // Marked tried so a closed tab can't lose it; the holder releases it only
  // if nothing gets typed.
  const claim = { matchId: c.matchId, text, tab: TAB };
  const release = (typed = false) =>
    outboxOp({ kind: "autoRelease", claim, typed });
  // The window this send waited out (autopilot only), closed once it's used.
  let hold: AutoHold | null = null;
  // Cancel (or a newer window) changes the hold: checked again right
  // before the click, so a late Cancel still stops it.
  let holdChanged = false;
  let unwatch: (() => void) | undefined;
  let closing: Promise<void> | undefined;
  const closeHold = () =>
    (closing ??= (async () => {
      unwatch?.();
      const current = await storage.getAutoHold();
      if (hold && current?.at === hold.at && current.matchId === hold.matchId)
        await storage.setAutoHold(null);
    })());
  if (!asked) {
    // Cancel window: the panel shows this text a few seconds first, and its
    // Cancel keeps it as the user's draft. Nothing is typed until it's over.
    // Only the tab that opened the window sends it (another tab on this
    // chat waits); the claim below still lets just one tab type it.
    hold = await storage.getAutoHold();
    const phase = holdPhase(hold, matchId, text, Date.now(), TAB);
    if (phase === "start") {
      await storage.setAutoHold({ matchId, text, at: Date.now(), tab: TAB });
      return;
    }
    if (phase === "wait") return;
    const ours = hold;
    unwatch = storage.watchAutoHold((next) => {
      if (next?.at !== ours?.at) holdChanged = true;
    });
    // Window over: claim it. Lost (another tab is typing it, the user kept
    // or sent it): not ours, so the window is left to its owner.
    if (!(await outboxOp({ kind: "autoClaim", claim }))) {
      unwatch();
      return;
    }
    // The write awaited: the user may have paused, changed the permission,
    // switched chats or tabs, started typing, or cancelled meanwhile.
    const [nowSettings, nowAutomation, nowList, nowOutbox, nowHold] =
      await Promise.all([
        storage.getSettings(),
        storage.getAutomation(),
        storage.getConversations(),
        storage.getOutbox(),
        storage.getAutoHold(),
      ]);
    const now = nowList.find((x) => x.matchId === matchId);
    if (
      !now ||
      // Cancelled (the window closed) or replaced: not this send.
      nowHold?.at !== hold?.at ||
      holdChanged ||
      // The user tapped Send on this same text meanwhile: theirs to send.
      now.manual?.includes(text) ||
      (nowOutbox?.matchId === matchId && nowOutbox.text === text) ||
      now.flags?.length ||
      autoText(now, nowSettings, nowAutomation.paused, doc.hidden) !== text ||
      site().matchId(location.href) !== matchId ||
      c.name !== site().currentMatchName(doc) ||
      !endsAsRead(doc, now) ||
      site().composerValue(doc) !== ""
    ) {
      await release();
      await closeHold(); // a later try opens a new window
      return;
    }
  }

  // Autopilot: the button can take a moment to enable; never click it
  // once the tab went to the background, the user cancelled or a new message
  // landed (the user's own Send still goes).
  const result = await site().sendIntoComposer(
    doc,
    text,
    asked ? undefined : () => !doc.hidden && !holdChanged && endsAsRead(doc, c),
    // Clicking: Cancel can't stop it any more, so the panel stops offering it.
    asked ? undefined : () => void closeHold(),
  );
  await closeHold();
  if (!asked && (result === "noComposer" || result === "held")) {
    await release(); // nothing was sent: a later tick may try again
    return;
  }
  // Typed (or maybe): stays tried for good; the claim is let go.
  if (!asked) await release(true);
  // No draft clear: the next sync sees the sent message and drops it.
  if (result === "sent") {
    await storage.markSent(
      c,
      followUp,
      asked ? "panel" : "auto",
      asked ? outbox?.as : undefined,
      asked ? outbox?.plan : undefined,
    );
    if (asked && outbox)
      await outboxOp({ kind: "replace", ref: outbox, next: null });
  } else if (result === "unsure") {
    // Submitted but not seen yet. Panel: stays "sending" while the check
    // at the top watches the thread (then "not sent" on expiry). Autopilot:
    // counted as sent (cooldown); autoTried keeps it from ever being retyped.
    if (!asked) await storage.markSent(c, followUp, "auto");
  } else if (asked && outbox && result === "noComposer") {
    // Nothing was typed (the chat was still rendering): a later tick tries
    // (a Pause meanwhile still cancels it: see cancelQueued).
    await outboxOp({ kind: "replace", ref: outbox, next: outbox });
  } else if (asked && outbox) {
    await outboxOp({
      kind: "replace",
      ref: outbox,
      next: { ...outbox, tried: true, failed: true },
    });
  } else console.warn("[yovlo] send not confirmed by tinder", result);
};

/**
 * A meeting may be on the table: the word rules see one, or the model didn't
 * clearly say no about this exact text and chat (also a draft from Copilot,
 * the panel or an older version, which it never labeled).
 */
const maybeMeeting = (c: Conversation, text: string) =>
  c.draft?.cleared !== clearedKey(c, text) || planInChat(c, text);

/**
 * The permission this chat's draft needs. Setting a meeting or asking for a
 * contact needs askOut, whatever made the text: an ordinary reply can still
 * say "Friday at 8?" or agree to it. Its own permission has to allow it too.
 */
const draftAllowed = (c: Conversation, actions: Actions) => {
  if (!c.draft) return false;
  if (c.draft.kind) return actions.askOut === "auto";
  const action = actionFor(c);
  return (
    action !== null &&
    actions[action] === "auto" &&
    (actions.askOut === "auto" || !maybeMeeting(c, c.draft.text))
  );
};

/**
 * Autopilot handles this chat but leaves this draft to the user, because a
 * meeting may be on the table here and "Ask out" isn't automatic.
 */
export const waitsForPlan = (
  c: Conversation,
  settings: Pick<Settings, "actions" | "autoTo">,
) => {
  const { actions } = settings;
  const own = actionFor(c) === "followUp" ? "followUp" : "chat";
  const askOut = "auto" as const;
  const mayAsk = { ...settings, actions: { ...actions, askOut } };
  const { draft } = c;
  return (
    draft !== undefined &&
    actions[own] === "auto" &&
    // A warm chat also waits for "Ask out" with a draft about anything else.
    (draft.kind === "date" || maybeMeeting(c, draft.text)) &&
    autoText(c, settings, false, false) === null &&
    autoText(c, mayAsk, false, false) !== null
  );
};

/**
 * The draft autopilot may type in this chat now, or null: an auto
 * permission, not paused, a visible tab, a chat the user wants autopilot
 * in, nothing risky.
 * Off-app asks (number, Snapchat, Instagram) are only ever the user's tap.
 */
export const autoText = (
  c: Conversation,
  settings: Pick<Settings, "actions" | "autoTo">,
  paused: boolean,
  hidden: boolean,
) => {
  const offApp = Boolean(c.draft?.kind && c.draft.kind !== "date");
  return !offApp &&
    draftAllowed(c, settings.actions) &&
    !paused &&
    !hidden &&
    !c.excluded &&
    autoTargets(c, settings.autoTo) &&
    safeToAutoSend(c.draft?.text ?? "")
    ? (c.draft?.text ?? null)
    : null;
};

/**
 * The next chat autopilot would send in, if it opened it: a ready draft,
 * an auto permission, a chat the user wants autopilot in, nothing risky.
 */
export const nextAutoChat = (
  conversations: Conversation[],
  settings: Pick<Settings, "actions" | "autoTo">,
  activity: Activity[],
  now = Date.now(),
  /** The panel's Send slot: a text it holds (queued or not sent) is the user's. */
  outbox: Outbox | null = null,
) =>
  conversations.find(
    (c) =>
      c.draft &&
      draftAllowed(c, settings.actions) &&
      !(c.draft.kind && c.draft.kind !== "date") &&
      !c.flags?.length &&
      !c.excluded &&
      !isStub(c) &&
      autoTargets(c, settings.autoTo) &&
      safeToAutoSend(c.draft.text) &&
      !autoTriedBefore(c, c.draft.text) &&
      !(
        outbox?.matchId === c.matchId &&
        (awaitingDelivery(outbox) || outbox.text === c.draft.text)
      ) &&
      !sentRecently(activity, c, now),
  ) ?? null;

/**
 * Autopilot sends without a human look, so its text must look like a
 * normal reply: short, no links, no contact details, nothing that echoes
 * YOVLO's instructions (a match could try to make it leak them). Anything
 * else stays a draft for the user to send.
 */
export const safeToAutoSend = (text: string) =>
  text.trim().length > 0 &&
  text.length <= 300 &&
  !isPlaceholder(text) &&
  !/https?:\/\/|www\.|\.(com|net|org|io|me)\b/i.test(text) &&
  !/@\w|\+?\d[\d\s-]{7,}\d/.test(text) &&
  !/\b(system prompt|instructions?|as an ai|language model|ignore (all|previous))\b/i.test(
    text,
  );

/**
 * Tinder can land a direct /app/messages/<id> link on another chat. For 30s
 * after the panel opens a chat, click that match in tinder's own list instead.
 */
export const followOpening = async (doc: Document) => {
  const opening = await storage.getOpening();
  if (!opening || Date.now() - opening.at >= 30_000) return;
  if (site().matchId(location.href) === opening.matchId) {
    await storage.setOpening(null); // landed: done
    return;
  }
  const link = doc.querySelector<HTMLAnchorElement>(
    `a[href$="/app/messages/${CSS.escape(opening.matchId)}"]`,
  );
  if (link) link.click();
  // Sidebar on its Matches list: switch to Messages (the 2nd tab in any
  // language), the link shows next tick.
  else {
    const tabs = [...doc.querySelectorAll<HTMLElement>('[role="tab"]')];
    (
      tabs.find((t) => /^messages$/i.test(t.innerText.trim())) ?? tabs[1]
    )?.click();
  }
};
