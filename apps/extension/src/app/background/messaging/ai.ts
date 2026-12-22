import { browser } from "wxt/browser";
import { z } from "zod";

import { Message, onMessage } from "~/lib/messaging";
import { MAX_PROMPT, MAX_SYSTEM, runNetwork } from "~/modules/yovlo/lib/llm";
import { DEFAULT_ORDER } from "~/modules/yovlo/lib/providers";
import { storage } from "~/modules/yovlo/lib/storage";

import type { Provider } from "~/modules/yovlo/lib/providers";

const aiChatRequest = z.object({
  provider: z.custom<Exclude<Provider, "builtin">>((p) =>
    DEFAULT_ORDER.some((o) => o === p && o !== "builtin"),
  ),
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
