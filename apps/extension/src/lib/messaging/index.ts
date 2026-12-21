import { defineExtensionMessaging } from "@webext-core/messaging";

import type { AiChatRequest } from "~/modules/yovlo/lib/llm";
import type { OutboxOp } from "~/modules/yovlo/lib/outbox";
import type { Settings } from "~/modules/yovlo/lib/storage";

export const Message = {
  /** Content script → background: network AI call (tinder's CSP blocks it). */
  AI_CHAT: "yovlo:aiChat",
  /** Panel → tinder tab: show this /app/… page in place (no reload). */
  OPEN_PATH: "yovlo:openPath",
  /** Panel → tinder tab: the swipe card on screen, for a First Impression. */
  CARD_INFO: "yovlo:cardInfo",
  /** Panel → tinder tab: put this text in the open First Impressions box. */
  FILL_IMPRESSION: "yovlo:fillImpression",
  /** Panel or tinder tab → background: one outbox change, run in order. */
  OUTBOX: "yovlo:outbox",
  /** Tinder tab → background: a settings change (never actions or AI). */
  SETTINGS: "yovlo:settings",
} as const;

export type Message = (typeof Message)[keyof typeof Message];

interface Messages {
  [Message.AI_CHAT]: (request: AiChatRequest) => string;
  [Message.OPEN_PATH]: (path: string) => boolean;
  [Message.CARD_INFO]: () => CardInfoReply | null;
  [Message.FILL_IMPRESSION]: (text: string) => boolean;
  [Message.OUTBOX]: (op: OutboxOp) => boolean;
  [Message.SETTINGS]: (patch: Partial<Settings>) => boolean;
}

/** The card on Tinder's swipe stack, as the panel needs it. */
export interface CardInfoReply {
  name?: string;
  age?: number;
  text: string;
}

// eslint-disable-next-line @typescript-eslint/unbound-method
export const { onMessage, sendMessage } = defineExtensionMessaging<Messages>();
