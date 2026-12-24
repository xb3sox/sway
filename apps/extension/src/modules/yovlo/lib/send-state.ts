import { useEffect, useState } from "react";

import {
  useActivity,
  useAutomation,
  useManualSends,
  useOutbox,
  useSends,
} from "./hooks";
import {
  BUSY_MS,
  SEND_GAP,
  boxState,
  hasEnded,
  movesOf,
  outOf,
  wordsOf,
} from "./sends";
import { cancelQueued } from "./storage";

import type { SendLog, SendRecord } from "./sends";
import type { Conversation } from "./storage";

/**
 * The rule in sends.ts for the panel, kept up to date as storage changes and
 * time passes.
 */
export const useSendStates = () => {
  const { pausedAt } = useAutomation();
  const manual = useManualSends();
  const log: SendLog = {
    sends: useSends(),
    outbox: cancelQueued(useOutbox(), pausedAt),
    activity: useActivity(),
  };
  const [, tick] = useState(0);
  // The last moment time alone still changes a state.
  const deadline = Math.max(
    log.outbox && !log.outbox.failed ? log.outbox.at + BUSY_MS : 0,
    ...[...Object.values(log.sends).flat(), ...log.activity].map(
      ({ at }) => at + SEND_GAP,
    ),
  );
  useEffect(() => {
    if (Date.now() >= deadline) return;
    const id = setInterval(() => {
      tick((n) => n + 1);
      if (Date.now() >= deadline) clearInterval(id);
    }, 5000);
    return () => clearInterval(id);
  }, [deadline]);

  // The panel's own list has no taps in it (see `getConversations`).
  const full = (c: Conversation): Conversation => ({
    ...c,
    manual: [...(c.manual ?? []), ...(manual[c.matchId] ?? [])],
  });
  return {
    log,
    box: (c: Conversation, text: string) => boxState(text, full(c), log),
    out: (c: Conversation) => outOf(full(c), log),
    words: (c: Conversation) => wordsOf(full(c), log),
    hasEnded: (held: SendRecord, c: Conversation) => hasEnded(held, c, log),
    moves: (list: Conversation[], limit?: number) =>
      movesOf(list.map(full), log, limit),
  };
};
