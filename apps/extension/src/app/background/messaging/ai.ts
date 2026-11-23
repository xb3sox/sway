import { browser } from "wxt/browser";
import { z } from "zod";

import { Message, onMessage } from "~/lib/messaging";
import { MAX_PROMPT, MAX_SYSTEM, runNetwork } from "~/modules/sway/lib/ai";
import { storage } from "~/modules/sway/lib/storage";

const aiChatRequest = z.object({
  provider: z.enum(["ollama", "openai", "cloud"]),
  system: z.string().min(1).max(MAX_SYSTEM),
  prompt: z.string().min(1).max(MAX_PROMPT),
  temperature: z.number().min(0).max(2).optional(),
  json: z.boolean().optional(),
});

// AI proxy for content scripts: tinder's page context blocks provider
// fetches (CORS/CSP); the background holds the host permissions.
onMessage(Message.AI_CHAT, async ({ data, sender }) => {
  if (sender.id !== browser.runtime.id) {
    throw new Error("AI proxy: unknown sender");
  }

  const request = aiChatRequest.parse(data);
  const settings = await storage.getSettings();

  return runNetwork(request.provider, request, settings);
});
