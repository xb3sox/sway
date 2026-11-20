import { Copy, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { storage } from "@/lib/storage";
import { composerRect, currentMatchName } from "@/lib/tinder";

/**
 * Conversation HUD: a clean card above tinder's composer showing SWAY's
 * drafted reply for the open thread (the engine drafts in the background;
 * the user reviews, taps copy, and sends it themselves).
 */
export const ComposerHud = () => {
  const [conversations, setConversations] = useState<
    Array<{ matchId: string; name: string; messages: Array<{ role: string }>; draft?: { text: string; at: number } }>
  >([]);
  const [anchor, setAnchor] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [name, setName] = useState("");

  useEffect(() => {
    void storage.getConversations().then(setConversations);

    const listener = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string,
    ) => {
      if (area === "local" && changes.conversations) {
        void storage.getConversations().then(setConversations);
      }
    };

    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, []);

  // Track the composer position + the open thread's name.
  useEffect(() => {
    const place = () => {
      setAnchor(composerRect(document));
      setName(currentMatchName(document));
    };

    place();
    const interval = setInterval(place, 700);

    return () => clearInterval(interval);
  }, []);

  const draft = useMemo(() => {
    const match = conversations.find((c) => c.name === name);

    return match?.draft ?? null;
  }, [conversations, name]);

  if (!anchor) {
    return null;
  }

  const copy = async () => {
    if (!draft) {
      return;
    }

    await navigator.clipboard.writeText(draft.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div
      className="bg-background/95 border-primary/25 text-foreground fixed z-[2147483646] flex flex-col gap-1.5 rounded-xl border p-2.5 shadow-lg backdrop-blur"
      style={{ top: anchor.top - 58, left: anchor.left, width: anchor.width }}
      data-testid="sway-composer-hud"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-primary flex items-center gap-1 text-xs font-semibold">
          <Sparkles aria-hidden className="size-3.5" /> SWAY
        </span>
        <span className="text-muted-foreground truncate text-[10px]">{name}</span>
      </div>

      {draft ? (
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-xs">“{draft.text}”</span>
          <Button size="sm" variant="outline" className="h-6 px-2 text-[10px]" onClick={() => void copy()}>
            <Copy className="size-3" />
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
      ) : (
        <span className="text-muted-foreground text-[10px]">
          SWAY is reading this chat — a draft will appear here.
        </span>
      )}
    </div>
  );
};
