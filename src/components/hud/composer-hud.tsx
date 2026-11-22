import { Check, Copy, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { useConversations, useT } from "@/lib/hooks";
import { storage } from "@/lib/storage";

import type { TranslationKey } from "@/lib/i18n";
import { composerRect, tinderMatchId } from "@/lib/tinder";

/**
 * Card above tinder's composer: the open thread's draft (copy, then send
 * yourself) or a scam warning. Hidden otherwise.
 */
export const ComposerHud = () => {
  const { t, rtl } = useT();
  const conversations = useConversations();
  const [anchor, setAnchor] = useState<ReturnType<typeof composerRect>>(null);
  const [matchId, setMatchId] = useState("");
  const [copied, setCopied] = useState(false);

  // tinder is a SPA: poll the composer position + open thread.
  useEffect(() => {
    const place = () => {
      setAnchor(composerRect(document));
      setMatchId(tinderMatchId(location.href));
    };
    place();
    const interval = setInterval(place, 700);
    return () => clearInterval(interval);
  }, []);

  const conversation = conversations.find((c) => c.matchId === matchId);

  const flagged = Boolean(conversation?.flags?.length);
  const draft = flagged ? null : conversation?.draft;

  // Only speak when there's something to act on — no idle chrome over tinder.
  if (!anchor || !matchId || (!flagged && !draft)) {
    return null;
  }

  return (
    <div
      dir={rtl ? "rtl" : "ltr"}
      className="bg-background/95 border-primary/25 text-foreground fixed z-[2147483646] flex items-center gap-2 rounded-xl border px-2.5 py-2 shadow-lg backdrop-blur"
      style={{ top: anchor.top - 60, left: anchor.left, width: anchor.width }}
      data-testid="sway-composer-hud"
    >
      <Sparkles aria-hidden className="text-primary size-3.5 shrink-0" />
      {flagged ? (
        <span className="text-destructive truncate text-xs">
          {t("inbox.scam")}:{" "}
          {conversation!
            .flags!.map((f) => t(`flag.${f}` as TranslationKey))
            .join(" · ")}
        </span>
      ) : draft ? (
        <>
          <span
            className="line-clamp-2 flex-1 text-xs leading-snug"
            title={draft.text}
          >
            {draft.text}
          </span>
          <Button
            size="sm"
            variant="outline"
            className="h-6 shrink-0 px-2 text-xs"
            onClick={() =>
              void navigator.clipboard.writeText(draft.text).then(() => {
                void storage.markDraftUsed(matchId);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              })
            }
          >
            {copied ? <Check /> : <Copy />}
            {copied ? t("inbox.copied") : t("inbox.copy")}
          </Button>
        </>
      ) : null}
    </div>
  );
};
