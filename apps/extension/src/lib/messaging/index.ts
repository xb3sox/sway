import { defineExtensionMessaging } from "@webext-core/messaging";
import * as z from "zod";

/**
 * Secure message-passing layer between the side panel and content scripts.
 * Only one exchange exists: an explicit, per-use request to extract the
 * visible page context of a supported dating platform. Content scripts
 * register no behavior on load — data leaves the page only in response to
 * this request, and the side panel validates the response before use
 * (page content is untrusted data).
 */

export const Message = {
  EXTRACT_PAGE: "extractPage",
} as const;

export type Message = (typeof Message)[keyof typeof Message];

export const pageExtractionSchema = z.object({
  platform: z.string().min(1),
  /** What kind of page the extraction came from. */
  pageType: z.string().min(1),
  /** Visible display name of the active match, when present. */
  matchName: z.string().max(200).nullish(),
  /** Match bio/about text, when visible on the page. */
  bio: z.string().max(2000).nullish(),
  /** Conversation thread in chronological order, when on a chat page. */
  messages: z
    .array(
      z.object({
        role: z.enum(["them", "me"]),
        content: z.string().min(1).max(4000),
        /** Original send time when the platform exposes it (ISO string). */
        // Mirrors the API's messageAddSchema — a non-ISO value would 422
        // every message POST and wedge the thread's sync.
        sentAt: z.string().datetime().optional(),
      }),
    )
    .max(200),
  extractedAt: z.string(),
});

export type PageExtraction = z.infer<typeof pageExtractionSchema>;

export type Messages = {
  [Message.EXTRACT_PAGE]: (data: {
    platform: "tinder";
  }) => PageExtraction | { error: string };
};

export const { onMessage, sendMessage } = defineExtensionMessaging<Messages>();
