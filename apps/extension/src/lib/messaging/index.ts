import { defineExtensionMessaging } from "@webext-core/messaging";

import type { AiChatRequest } from "~/modules/sway/lib/ai";

export const Message = {
  HELLO: "hello",
  /** Content script → background: network AI call (tinder's CSP blocks it). */
  AI_CHAT: "sway:aiChat",
} as const;

export type Message = (typeof Message)[keyof typeof Message];

interface Messages {
  [Message.HELLO]: (filename: string) => string;
  [Message.AI_CHAT]: (request: AiChatRequest) => string;
}

// eslint-disable-next-line @typescript-eslint/unbound-method
export const { onMessage, sendMessage } = defineExtensionMessaging<Messages>();
