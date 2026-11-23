import { defineExtensionMessaging } from "@webext-core/messaging";

import type { AiChatRequest } from "~/modules/sway/lib/llm";

export const Message = {
  /** Content script → background: network AI call (tinder's CSP blocks it). */
  AI_CHAT: "sway:aiChat",
} as const;

export type Message = (typeof Message)[keyof typeof Message];

interface Messages {
  [Message.AI_CHAT]: (request: AiChatRequest) => string;
}

// eslint-disable-next-line @typescript-eslint/unbound-method
export const { onMessage, sendMessage } = defineExtensionMessaging<Messages>();
