import { looksConfirmed, nextMoves } from "./learn";
import { hasArrived, isSameText, newerThan } from "./reply-box";

import type { AskWay } from "./ask";
import type { Move } from "./learn";
import type { Thread } from "./reply-box";
import type { Activity, ActivityKind, Conversation, Outbox } from "./storage";

/** Only unclaimed sends may expire without a delivery check. */
export const BUSY_MS = 60_000;

/** The pause between two sends in a chat, and how long "Sent" is believed. */
export const SEND_GAP = 10 * 60_000;

/** How long an ended send is kept, so Autopilot's can still be logged. */
const KEEP_MS = 24 * 60 * 60_000;

export const awaitingDelivery = (entry: Outbox | null) =>
  entry?.tried === true && !entry.failed;

/**
 * One message handed to Tinder: its exact words, when, and the end of the
 * thread as it was. Written only by the background. Local, never synced.
 */
export interface SendRecord {
  text: string;
  at: number;
  /** The panel Send it belongs to (`Outbox.id`). */
  id?: string;
  thread: Thread;
  /** Typing started, so it may be out. */
  tried?: boolean;
  auto?: boolean;
  /** Autopilot's: what to log once Tinder shows it. */
  followUp?: boolean;
  way?: AskWay;
  /** Seen in Tinder and logged. */
  seen?: boolean;
  /** The user looked in Tinder: the words are a draft again. */
  checked?: boolean;
}

export type SendRecords = Record<string, SendRecord[]>;

/** Everything the rule reads. `outbox` as `cancelQueued` shows it. */
export interface SendLog {
  sends: SendRecords;
  outbox: Outbox | null;
  activity: Activity[];
}

/** How words are marked: only "draft" is not sent yet. */
export type BoxState = "empty" | "draft" | OutState;
export type OutState = "sending" | "sent" | "unsure";

/** unsure: submitted but never seen in the thread, so it may have landed. */
export type SendStatus = OutState | "failed" | null;

/** On its way, out, or maybe out: never shown or counted as a draft. */
export const isOut = (state: BoxState): state is OutState =>
  state !== "draft" && state !== "empty";

/** The activity kinds that put a message in the chat. */
const SENDS: ReadonlySet<ActivityKind> = new Set<ActivityKind>([
  "sent",
  "followUp",
  "invite",
]);

type Who = Pick<Conversation, "matchId" | "name">;

/** Logged for this chat. Entries from before ids were kept go by name. */
const isAbout = (a: Activity, c: Who) =>
  a.matchId ? a.matchId === c.matchId : a.name === c.name;

const isSendTo = (a: Activity, c: Who) => isAbout(a, c) && SENDS.has(a.kind);

/** Safety net: at most one YOVLO send per chat every 10 minutes, whatever asked. */
export const sentRecently = (activity: Activity[], c: Who, now = Date.now()) =>
  activity.some((a) => isSendTo(a, c) && now - a.at < SEND_GAP);

/**
 * `sentRecently`, also for Autopilot's sends that were never seen. Checking
 * the chat frees the user's own Send, not Autopilot. Autopilot also waits
 * while a message may be out: another one could say it twice.
 */
export const isResting = (
  log: SendLog,
  c: Conversation,
  by: "panel" | "auto",
  now = Date.now(),
) =>
  sentRecently(log.activity, c, now) ||
  (log.sends[c.matchId] ?? []).some(
    (r) =>
      r.auto &&
      r.tried &&
      now - r.at < SEND_GAP &&
      (by === "auto" || !r.checked),
  ) ||
  (by === "auto" && outOf(c, log, now)?.state === "unsure");

/** What the panel shows after Send, derived from the outbox + activity log. */
export const sendStatus = (
  outbox: Outbox | null,
  activity: Activity[],
  c: Who,
  now = Date.now(),
): SendStatus => {
  if (
    outbox?.matchId === c.matchId &&
    (awaitingDelivery(outbox) || now - outbox.at < SEND_GAP)
  ) {
    if (outbox.failed) return "failed";
    if (now - outbox.at < BUSY_MS) return "sending";
    return outbox.tried ? "unsure" : "failed";
  }
  return activity.some(
    (a) => isAbout(a, c) && a.via === "panel" && now - a.at < 2 * 60_000,
  )
    ? "sent"
    : null;
};

const isInSlot = (r: SendRecord, c: Who, outbox: Outbox | null) =>
  outbox?.matchId === c.matchId &&
  (r.id === undefined ? outbox.at === r.at : outbox.id === r.id);

/** This chat's sends, oldest first. */
const recordsOf = (c: Conversation, { sends, outbox, activity }: SendLog) => {
  const own = [...(sends[c.matchId] ?? [])];
  if (
    outbox?.matchId === c.matchId &&
    !own.some((r) => isInSlot(r, c, outbox))
  ) {
    const { text, at, id, tried } = outbox;
    own.push({ text, at, id, tried, thread: c.messages });
  }
  // Sends from before records were kept: the thread moves on with the draft,
  // so while the draft is here, what it was logged for has not been seen.
  const { draft } = c;
  if (!draft || own.some((r) => isSameText(r.text, draft.text))) return own;
  const isIn = (texts?: string[]) =>
    texts?.some((x) => isSameText(x, draft.text)) ?? false;
  const old = activity.find(
    (a) =>
      isSendTo(a, c) &&
      a.at >= draft.at &&
      // A later one belongs to the record it was logged for.
      own.every((r) => a.at < r.at) &&
      (a.via === "auto"
        ? isIn(c.autoTried)
        : a.as !== "edited" && a.as !== "own" && isIn(c.manual)),
  );
  return old
    ? [
        { text: draft.text, at: old.at, tried: true, thread: c.messages },
        ...own,
      ]
    : own;
};

/** The thread shows the message, or anything newer than what was known. */
const isOver = (r: SendRecord, thread: Thread) =>
  r.thread.length ? newerThan(thread, r.thread).length > 0 : thread.length > 0;

/** When Tinder took it: logged after it, and before the chat's next send. */
const landedAt = (r: SendRecord, c: Conversation, log: SendLog) =>
  log.activity.findLast(
    (a) =>
      isSendTo(a, c) &&
      a.at >= r.at &&
      !(log.sends[c.matchId] ?? []).some((x) => x.at > r.at && x.at <= a.at),
  )?.at;

/**
 * The one rule. A message is out until the synced chat shows it or anything
 * newer. For the waiting time it reads "sent"; after that nobody knows, until
 * the user has checked. A send that surely failed is null, like one that ended.
 */
const stateOf = (
  r: SendRecord,
  c: Conversation,
  log: SendLog,
  now: number,
): OutState | null => {
  if (r.checked) return null;
  if (isInSlot(r, c, log.outbox)) {
    const status = sendStatus(log.outbox, [], c, now);
    // Still being sent: a new message from them does not stop it.
    if (status === "sending")
      return hasArrived(c.messages, r) ? null : "sending";
    return status === "unsure" && !isOver(r, c.messages) ? "unsure" : null;
  }
  if (isOver(r, c.messages)) return null;
  const landed = landedAt(r, c, log);
  if (landed !== undefined) return now - landed < SEND_GAP ? "sent" : "unsure";
  if (!r.tried) return null;
  return now - r.at < BUSY_MS ? "sending" : "unsure";
};

/**
 * Autopilot's message that nobody saw land, and `thread` now shows: it still
 * has to be logged. Its own tab gets the first minute to see it.
 */
export const unloggedAuto = (
  c: Conversation,
  log: SendLog,
  thread: Thread,
  now = Date.now(),
) =>
  log.sends[c.matchId]?.find(
    (r) =>
      r.auto &&
      r.tried &&
      !r.seen &&
      now - r.at >= BUSY_MS &&
      landedAt(r, c, log) === undefined &&
      hasArrived(thread, r),
  );

/** The newest send of these words in this chat. */
export const recordOf = (text: string, c: Conversation, log: SendLog) =>
  recordsOf(c, log).findLast((r) => isSameText(r.text, text));

/** Whether these words are a draft. It goes by the text: other words are new. */
export const boxState = (
  text: string,
  c: Conversation,
  log: SendLog,
  now = Date.now(),
): BoxState => {
  if (!text.trim()) return "empty";
  const r = recordOf(text, c, log);
  return (r && stateOf(r, c, log, now)) ?? "draft";
};

/** The chat's newest message that is out, or may be. */
export const outOf = (c: Conversation, log: SendLog, now = Date.now()) => {
  for (const record of recordsOf(c, log).toReversed()) {
    const state = stateOf(record, c, log, now);
    if (state) return { record, state };
  }
  return null;
};

/** Words the box offers when the chat opens: those out, or just checked. */
export const wordsOf = (c: Conversation, log: SendLog, now = Date.now()) =>
  outOf(c, log, now)?.record ??
  recordsOf(c, log).findLast(
    (r) => r.checked && r.at > (c.draft?.at ?? 0) && !isOver(r, c.messages),
  );

/** The chat moved on past `held`, so its words leave the box. */
export const hasEnded = (
  held: SendRecord,
  c: Conversation,
  log: SendLog,
  now = Date.now(),
) => {
  const r = (log.sends[c.matchId] ?? []).find((x) => x.at === held.at);
  // Removed: it failed, or is not read yet. Only the message itself ends it.
  if (!r) return hasArrived(c.messages, held);
  if (stateOf(r, c, log, now)) return false;
  // A draft again (checked, or it surely failed): their reply leaves it be.
  if (r.checked || (isInSlot(r, c, log.outbox) && !log.outbox?.tried))
    return hasArrived(c.messages, r);
  return isOver(r, c.messages);
};

/** The slot's Send still holds back every other one. */
export const isSlotBusy = (
  { outbox, ...log }: SendLog,
  c: Conversation | undefined,
  now = Date.now(),
) => {
  if (!outbox || !awaitingDelivery(outbox)) return false;
  if (!c || now - outbox.at < BUSY_MS) return true;
  return recordsOf(c, { outbox, ...log }).some(
    (r) =>
      isInSlot(r, c, outbox) && stateOf(r, c, { outbox, ...log }, now) !== null,
  );
};

/** The slot as the next send sees it: one whose chat moved on is let go. */
export const slotOf = (
  log: SendLog,
  conversations: Conversation[],
  now = Date.now(),
) => {
  const { outbox } = log;
  const c = conversations.find((x) => x.matchId === outbox?.matchId);
  return awaitingDelivery(outbox) && !isSlotBusy(log, c, now) ? null : outbox;
};

/** The slot's Send may be out: the user has to look before the next one. */
export const isSlotUnsure = (
  log: SendLog,
  c: Conversation | undefined,
  now = Date.now(),
) =>
  log.outbox !== null &&
  now - log.outbox.at >= BUSY_MS &&
  isSlotBusy(log, c, now);

/**
 * What needs the user (Today and the toolbar badge). A chat with a message
 * out is nobody's next move, except for a date they said yes to.
 */
export const movesOf = (
  conversations: Conversation[],
  log: SendLog,
  limit?: number,
  now = Date.now(),
): Move[] =>
  nextMoves(
    conversations.flatMap((c) =>
      !outOf(c, log, now)
        ? [c]
        : looksConfirmed(c)
          ? [{ ...c, draft: undefined }]
          : [],
    ),
    limit,
  );

/** The end of a thread, enough to find it again. */
export const endOf = (thread: Thread): Thread =>
  thread.slice(-6).map(({ role, content }) => ({ role, content }));

/**
 * Adds a send. The same words again are one send; long-ended ones go. One that
 * may still be out always stays, however many there are.
 */
export const withSend = (
  list: SendRecord[] | undefined,
  record: SendRecord,
  thread: Thread,
) => [
  ...(list ?? []).filter(
    (r) =>
      !isSameText(r.text, record.text) &&
      (!isOver(r, thread) || record.at - r.at < SEND_GAP),
  ),
  record,
];

/**
 * Without the chats where every message ended over a day ago. A chat that is
 * not in the list stays: nothing shows how its messages ended.
 */
export const withoutEnded = (
  sends: SendRecords,
  conversations: Conversation[],
  now = Date.now(),
): SendRecords => {
  const threads = new Map(conversations.map((c) => [c.matchId, c.messages]));
  return Object.fromEntries(
    Object.entries(sends).filter(([matchId, list]) => {
      const thread = threads.get(matchId);
      return (
        !thread || list.some((r) => !isOver(r, thread) || now - r.at < KEEP_MS)
      );
    }),
  );
};
