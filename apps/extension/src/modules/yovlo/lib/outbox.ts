import { Message, sendMessage } from "~/lib/messaging";

import { slotError } from "./plan-view";
import { storage } from "./storage";

import type {
  AutoHold,
  AutomationState,
  Conversation,
  Outbox,
} from "./storage";

/** Only unclaimed sends may expire without a delivery check. */
export const BUSY_MS = 60_000;

export const awaitingDelivery = (entry: Outbox | null) =>
  entry?.tried === true && !entry.failed;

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
  | { kind: "keep"; ref: AutoHold }
  /**
   * Tinder tab: take Autopilot's text in a chat to type it. One tab wins
   * (the same chat can be open in two); it holds the claim until it lets go.
   */
  | { kind: "autoClaim"; claim: AutoClaim }
  /**
   * The holder only: let go. Untyped, the text is free again (a later tick
   * may try it); typed, it stays tried for good.
   */
  | { kind: "autoRelease"; claim: AutoClaim; typed: boolean }
  /**
   * Tester survey answered or dismissed: one queue for every panel, so only
   * the first close (in any window) is recorded and sent.
   */
  | { kind: "surveyClose"; at: number };

/** Autopilot's text in one chat, and the tab (per page load) that wants it. */
export interface AutoClaim {
  matchId: string;
  text: string;
  tab: string;
}

/** Autopilot already typed this text in this chat, or the user tapped Send on it. */
export const autoTriedBefore = (
  c: Pick<Conversation, "autoTried" | "manual">,
  text: string,
) => (c.autoTried?.includes(text) || c.manual?.includes(text)) ?? false;

/** Remembers an autopilot attempt, newest last, once. */
export const withTried = (tried: string[] | undefined, text: string) =>
  tried?.includes(text) ? tried : [...(tried ?? []), text];

/** Undoes withTried when nothing was typed. */
export const withoutTried = (tried: string[] | undefined, text: string) =>
  tried?.filter((t) => t !== text);

const claimKey = ({ matchId, text }: AutoClaim) =>
  JSON.stringify([matchId, text]);

/**
 * Whether `claim` may be taken: nobody holds it, it was never tried, and it
 * isn't the user's (sent from the panel, or in the Send slot). Pure.
 */
export const canAutoClaim = (
  c: Pick<Conversation, "autoTried" | "manual"> | undefined,
  outbox: Outbox | null,
  holders: ReadonlyMap<string, string>,
  claim: AutoClaim,
) =>
  c !== undefined &&
  !holders.has(claimKey(claim)) &&
  !autoTriedBefore(c, claim.text) &&
  !(
    outbox?.matchId === claim.matchId &&
    (awaitingDelivery(outbox) || outbox.text === claim.text)
  );

/** Whether `claim`'s tab holds it (only the holder types or releases). */
export const holdsAutoClaim = (
  holders: ReadonlyMap<string, string>,
  claim: AutoClaim,
) => holders.get(claimKey(claim)) === claim.tab;

/**
 * Autopilot claims held right now (background memory). If the worker
 * restarts mid-send the text stays tried: never typed twice, at worst once less.
 */
const autoHolders = new Map<string, string>();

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
  if (
    op.kind === "automation" ||
    op.kind === "wipe" ||
    op.kind === "keep" ||
    op.kind === "autoClaim" ||
    op.kind === "autoRelease" ||
    op.kind === "surveyClose"
  )
    return { next: current, ok: false };
  if (op.kind === "enqueue") {
    const live =
      current !== null && !current.failed && op.now - current.at < BUSY_MS;
    // A timeout cannot prove that the site rejected a submitted message.
    const busy =
      awaitingDelivery(current) ||
      (live && current.matchId !== op.entry.matchId);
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
      autoHolders.clear();
      return true;
    }
    if (op.kind === "autoClaim") {
      const [list, outbox] = await Promise.all([
        storage.getConversations(),
        storage.getOutbox(),
      ]);
      const c = list.find((x) => x.matchId === op.claim.matchId);
      if (!canAutoClaim(c, outbox, autoHolders, op.claim)) return false;
      autoHolders.set(claimKey(op.claim), op.claim.tab);
      try {
        await storage.updateConversation(op.claim.matchId, (x) => ({
          ...x,
          autoTried: withTried(x.autoTried, op.claim.text),
        }));
      } catch (error) {
        autoHolders.delete(claimKey(op.claim));
        throw error;
      }
      return true;
    }
    if (op.kind === "autoRelease") {
      if (!holdsAutoClaim(autoHolders, op.claim)) return false;
      // Typed: the holder entry stays, so even if a tab's sync rewrites the
      // list from an older copy (dropping autoTried), no tab claims it again.
      if (op.typed) return true;
      autoHolders.delete(claimKey(op.claim));
      await storage.updateConversation(op.claim.matchId, (x) => ({
        ...x,
        autoTried: withoutTried(x.autoTried, op.claim.text),
      }));
      return true;
    }
    if (op.kind === "surveyClose") {
      const survey = await storage.getSurvey();
      if (survey.doneAt !== undefined) return false;
      await storage.setSurvey({ ...survey, doneAt: op.at });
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
    const current = await storage.getOutbox();
    const { next, ok } = applyOutbox(current, op);
    if (!ok) return false;
    // Recheck delayed invitations and manual retries in the serialized writer.
    if ((op.kind === "enqueue" || op.kind === "claim") && next?.plan) {
      const list = await storage.getConversations();
      const thread = list.find((c) => c.matchId === next.matchId);
      const others = list
        .filter((c) => c.matchId !== next.matchId)
        .map((c) => c.date?.when);
      if (
        !thread ||
        thread.flags?.length ||
        slotError(next.plan.when, others)
      ) {
        if (op.kind === "claim")
          await storage.setOutbox({ ...next, tried: false, failed: true });
        return false;
      }
    }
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
