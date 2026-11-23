import { defineBackground } from "wxt/utils/define-background";
import { z } from "zod";

import { AI_CHAT, MAX_PROMPT, MAX_SYSTEM, isSlop, runNetwork } from "@/lib/ai";
import { withTriage } from "@/lib/analyze";
import { nextMoves } from "@/lib/learn";
import { KEYS, storage } from "@/lib/storage";

/** Toolbar badge = chats that need the user now (opened chats only). */
const updateBadge = async () => {
  const conversations = (await storage.getConversations()).map((c) =>
    withTriage(c),
  );
  const n = nextMoves(conversations, Infinity).filter(
    (m) => m.conversation.messages.length > 0,
  ).length;
  await chrome.action.setBadgeBackgroundColor({ color: "#8b5cf6" });
  await chrome.action.setBadgeText({ text: n ? String(n) : "" });
};

const aiChatRequest = z.object({
  type: z.literal(AI_CHAT),
  provider: z.enum(["ollama", "openai"]),
  system: z.string().min(1).max(MAX_SYSTEM),
  prompt: z.string().min(1).max(MAX_PROMPT),
  temperature: z.number().min(0).max(2).optional(),
});

export default defineBackground(() => {
  // Toolbar click opens the side panel — the whole product surface.
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error) => console.error("[sway] panel behavior", error));

  void updateBadge();

  // Drafts saved by older builds can break today's rules (looks, made-up
  // photos, AI words): drop them on update so they're drafted again.
  chrome.runtime.onInstalled.addListener(
    () =>
      void storage.updateConversations((list) =>
        list.some((c) => c.draft && isSlop(c.draft.text))
          ? list.map((c) =>
              c.draft && isSlop(c.draft.text) ? { ...c, draft: undefined } : c,
            )
          : list,
      ),
  );
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes[KEYS.conversations]) void updateBadge();
  });

  // AI proxy for content scripts: tinder's page context blocks provider
  // fetches (CORS/CSP); the background holds the host permissions.
  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    const request = aiChatRequest.safeParse(message);

    if (sender.id !== chrome.runtime.id || !request.success) {
      return false;
    }

    void storage
      .getSettings()
      .then((settings) =>
        runNetwork(request.data.provider, request.data, settings),
      )
      .then(
        (text) => reply({ text }),
        (error: unknown) => reply({ error: String(error) }),
      );

    return true; // async reply
  });
});
