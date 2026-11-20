import { chat, voiceSystem } from "@/lib/ai";
import { storage } from "@/lib/storage";
import { detectFlags } from "@/lib/analyze";
import { currentMatchName } from "@/lib/tinder";

/**
 * Background auto-draft loop (runs on tinder pages): for every synced
 * thread that needs a reply and has no fresh draft, draft one with the
 * AI chain (built-in/Ollama work from content scripts). Runs every 20s.
 */
let stop: (() => void) | null = null;

export const startAutoDraft = () => {
  if (stop) {
    return stop;
  }

  let cancelled = false;

  void (async () => {
    for (;;) {
      if (cancelled || document.hidden) {
        await sleep(8000);
        continue;
      }

      try {
        const [settings, conversations] = await Promise.all([
          storage.getSettings(),
          storage.getConversations(),
        ]);
        const automation = await storage.getAutomation();

        if (automation.paused) {
          await sleep(10000);
          continue;
        }

        const needsDraft = conversations.filter((c) => {
          if (c.flags?.length) return false;
          if (c.draft) return false;
          const last = c.messages.at(-1);
          return c.triage?.category === "needs_reply" && last?.role === "them";
        });

        for (const conversation of needsDraft) {
          if (cancelled) return;

          const draft = await chat({
            system: await voiceSystem(
              `Draft ONE short reply (1-2 sentences) to ${conversation.name}. Move toward meeting in real life when natural. Output only the reply.`,
            ),
            prompt: conversation.messages
              .slice(-10)
              .map((m) => `${m.role === "me" ? "User" : conversation.name}: ${m.content}`)
              .join("\n"),
            temperature: 0.9,
          });

          const text = draft.trim().split("\n")[0]?.trim();

          if (text) {
            await storage.setDraft(conversation.matchId, text);
          }
        }
      } catch (error) {
        console.warn("[sway] auto-draft failed", error);
      }

      await sleep(20_000);
    }
  })();

  stop = () => {
    cancelled = true;
    stop = null;
  };

  return stop;
};

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Auto-send executor: when autoSend is on and a draft exists for the OPEN
 * thread, types it into tinder's composer and sends — max one per tick.
 */
export const autoSendDraft = (doc: Document): boolean => {
  const composer = doc.querySelector<HTMLTextAreaElement>(
    'textarea[placeholder="Type a message"]',
  );

  if (!composer) {
    return false;
  }

  const name = currentMatchName(doc);

  if (!name) {
    return false;
  }

  // Read synchronously into a flag — the actual send happens async.
  void (async () => {
    const [conversations, settings] = await Promise.all([
      storage.getConversations(),
      storage.getSettings(),
    ]);

    const conversation = conversations.find(
      (c) => c.name.trim().toLowerCase() === name.toLowerCase(),
    );
    const draft = conversation?.draft;

    if (!draft || settings.autoSend === false) {
      return;
    }

    const { typeIntoComposer } = await import("./tinder");

    if (typeIntoComposer(doc, draft.text, true)) {
      await storage.setConversations(
        conversations.map((c) =>
          c.matchId === conversation.matchId ? { ...c, draft: undefined } : c,
        ),
      );
    }
  })();

  return true;
};
