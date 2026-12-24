import { useEffect, useState } from "react";

import { boxState } from "./auto-draft";
import { useActivity, useAutomation, useManualSends, useOutbox } from "./hooks";
import { BUSY_MS } from "./outbox";
import { reopenBox } from "./reply-box";
import { cancelQueued } from "./storage";
import { unsentReplies } from "./unsent";

import type { BoxState } from "./auto-draft";
import type { Conversation } from "./storage";

/**
 * The one answer to "is this message still a draft?", kept up to date: for a
 * message box (`box`), and for a chat in a list (`reply`), which asks about
 * the words its box would show when opened.
 */
export const useSendStates = () => {
  const { pausedAt } = useAutomation();
  const outbox = cancelQueued(useOutbox(), pausedAt);
  const activity = useActivity();
  const manual = useManualSends();
  const [, tick] = useState(0);
  // Re-check while sending, so an expired send turns into "not sent" or
  // "may have sent".
  const deadline = outbox && !outbox.failed ? outbox.at + BUSY_MS : 0;
  useEffect(() => {
    if (Date.now() >= deadline) return;
    const id = setInterval(() => {
      tick((n) => n + 1);
      if (Date.now() >= deadline) clearInterval(id);
    }, 5000);
    return () => clearInterval(id);
  }, [deadline]);

  const box = (
    c: Conversation,
    text: string,
    sent?: { text: string; at?: number },
  ): BoxState =>
    boxState(
      text,
      { ...c, manual: [...(c.manual ?? []), ...(manual[c.matchId] ?? [])] },
      outbox,
      activity,
      sent,
    );
  const reply = (c: Conversation) => {
    const { text, sent } = reopenBox(c, unsentReplies.get(c.matchId));
    return box(c, text, sent);
  };
  return { outbox, activity, box, reply };
};

/** On its way, out, or maybe out: never shown or counted as a draft. */
export const isOut = (
  state: BoxState,
): state is Exclude<BoxState, "draft" | "empty"> =>
  state !== "draft" && state !== "empty";
