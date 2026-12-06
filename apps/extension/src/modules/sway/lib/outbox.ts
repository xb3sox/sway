import { Message, sendMessage } from "~/lib/messaging";

import { storage } from "./storage";

import type {
  AutoHold,
  AutomationState,
  Conversation,
  Outbox,
} from "./storage";

/** A Send in another chat blocks a new one for this long (then it's stale). */
export const BUSY_MS = 60_000;

/** One Send, by chat and tap time: a claim or update names the one it means. */
export interface OutboxRef {
  id?: string;
  matchId: string;
  at: number;
}

/**
 * Every change to the one outbox slot. The background service worker runs
 * them one at a time, so a read and its write can't interleave with another
 * context's (the panel's Send, the Tinder tab's claim).
 */
export type OutboxOp =
  /** Panel Send: refused while another chat's Send is still in flight. */
  | {
      kind: "enqueue";
      entry: Outbox;
      now: number;
      /** Draft learning, in the same step (so Delete all can't miss it). */
      learn?: { draft: Conversation["draft"]; base?: string };
    }
  /** Tinder tab: take a queued Send to type it (once; never after a Pause). */
  | { kind: "claim"; ref: OutboxRef }
  /** Mark failed, requeue or clear, only while the slot holds that Send. */
  | { kind: "replace"; ref: OutboxRef; next: Outbox | null }
  /**
   * Pause / Resume from any panel: in the same queue, so a stale Resume
   * can't restore an older Pause time, and Pause is ordered with claims.
   */
  | { kind: "automation"; patch: Partial<AutomationState> }
  /** Delete all data: after every Send before it, so none writes text back. */
  | { kind: "wipe" }
  /**
   * Cancel in autopilot's window: the text becomes the user's (a draft
   * autopilot never sends) and that window closes.
   */
  | { kind: "keep"; ref: AutoHold };

const isSend = (x: Outbox | null, ref: OutboxRef) =>
  x?.matchId === ref.matchId &&
  x.at === ref.at &&
  // Sends from before ids existed match on chat and time alone.
  (x.id === undefined || ref.id === undefined || x.id === ref.id);

/**
 * The slot after `op`, and whether it applied. Pure: `current` is the slot
 * as the sender sees it (a Send queued before a Pause already reads failed).
 */
export const applyOutbox = (
  current: Outbox | null,
  op: OutboxOp,
): { next: Outbox | null; ok: boolean } => {
  if (op.kind === "automation" || op.kind === "wipe" || op.kind === "keep")
    return { next: current, ok: false };
  if (op.kind === "enqueue") {
    const live =
      current !== null && !current.failed && op.now - current.at < BUSY_MS;
    // Another chat's Send in flight, or this chat's being typed right now
    // (its tab holds the claim: replacing it would let the old text go).
    const busy =
      live && (current.matchId !== op.entry.matchId || current.tried === true);
    return busy ? { next: current, ok: false } : { next: op.entry, ok: true };
  }
  if (!isSend(current, op.ref) || !current) return { next: current, ok: false };
  if (op.kind === "claim") {
    if (current.failed || current.tried) return { next: current, ok: false };
    return { next: { ...current, tried: true }, ok: true };
  }
  return { next: op.next, ok: true };
};

let queue: Promise<unknown> = Promise.resolve();

/** Runs `op` on the stored slot after every op before it (background only). */
export const runOutboxOp = (op: OutboxOp): Promise<boolean> => {
  const previous = queue;
  const run = (async () => {
    await previous;
    if (op.kind === "automation") {
      await storage.setAutomation(op.patch);
      // Pause closes autopilot's cancel window: a Resume opens a fresh one.
      if (op.patch.paused) await storage.setAutoHold(null);
      return true;
    }
    if (op.kind === "wipe") {
      await storage.clearAll();
      return true;
    }
    if (op.kind === "keep") {
      const { matchId, text } = op.ref;
      await markManual(matchId, text);
      const hold = await storage.getAutoHold();
      if (
        hold?.matchId === matchId &&
        hold.text === text &&
        hold.at === op.ref.at
      )
        await storage.setAutoHold(null);
      return true;
    }
    const { next, ok } = applyOutbox(await storage.getOutbox(), op);
    if (!ok) return false;
    // A text the user tapped Send on stays theirs for good: if Pause cancels
    // it or it ends "not sent", autopilot never sends it on its own later.
    // Saved first: if it fails, nothing is queued.
    if (op.kind === "enqueue")
      await markManual(op.entry.matchId, op.entry.text);
    await storage.setOutbox(next);
    if (op.kind === "enqueue" && op.learn)
      await storage.learnFromSend(op.learn.draft, op.entry.text, op.learn.base);
    return true;
  })();
  // A failed op must not block the ones after it.
  queue = run.catch(() => undefined);
  return run;
};

/** The text is the user's in this chat: autopilot never sends it (background only). */
const markManual = async (matchId: string, text: string) => {
  const sends = await storage.getManualSends();
  const mine = sends[matchId] ?? [];
  if (!mine.includes(text))
    await storage.setManualSends({ ...sends, [matchId]: [...mine, text] });
};

/** Any context: ask the background to run `op`; true when it applied. */
export const outboxOp = (op: OutboxOp) => sendMessage(Message.OUTBOX, op);
