import { defineBackground } from "wxt/utils/define-background";
import { z } from "zod";

import { AI_CHAT, MAX_PROMPT, MAX_SYSTEM, runNetwork } from "@/lib/ai";
import { storage } from "@/lib/storage";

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
