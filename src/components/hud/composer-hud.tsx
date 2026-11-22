import {
  Bot,
  BotOff,
  CalendarCheck,
  CalendarHeart,
  SendHorizontal,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
} from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { draftFor } from "@/lib/ai";
import { useConversations, useT } from "@/lib/hooks";
import { dateReady, looksConfirmed } from "@/lib/learn";
import { storage } from "@/lib/storage";
import { composerRect, tinderMatchId, typeIntoComposer } from "@/lib/tinder";
import { cn } from "@/lib/utils";

import type { DraftMode } from "@/lib/ai";
import type { TranslationKey } from "@/lib/i18n";

/**
 * The action surface, inside tinder, above the message box: the draft
 * (insert → you press send), new draft, "not my style", ask out / date
 * confirmed, per-chat autopilot, and scam warnings. The side panel only
 * controls; every chat action happens here.
 */
export const ComposerHud = () => {
  const { t, rtl } = useT();
  const conversations = useConversations();
  const [anchor, setAnchor] = useState<ReturnType<typeof composerRect>>(null);
  const [matchId, setMatchId] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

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

  useEffect(() => setFailed(false), [matchId]);

  const c = conversations.find((x) => x.matchId === matchId);

  if (!anchor || !c) {
    return null;
  }

  const flagged = Boolean(c.flags?.length);
  const draft = async (mode: DraftMode = "auto") => {
    setBusy(true);
    setFailed(false);
    try {
      const result = await draftFor(c, mode);
      if (result.text)
        await storage.setDraft(
          c.matchId,
          result.text,
          c.messages.length,
          result.kind,
        );
      else setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  // One tap: fill tinder's box and press its Send button.
  const send = () => {
    if (c.draft && typeIntoComposer(document, c.draft.text, true))
      void storage.markDraftUsed(c.matchId);
  };
  const toggle = (patch: { safe?: boolean; excluded?: boolean }) =>
    void storage.updateConversation(c.matchId, (x) => ({ ...x, ...patch }));

  // Tinder sets html{font-size:10px}; our rem-based UI would shrink to 62.5%.
  // zoom restores real sizes; positions are divided by it (zoom scales them too).
  const z =
    16 / (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16);

  return (
    <div
      dir={rtl ? "rtl" : "ltr"}
      className={cn(
        "bg-background/95 text-foreground fixed z-[2147483646] flex flex-col gap-2 rounded-xl border p-2.5 shadow-lg backdrop-blur",
        flagged ? "border-destructive/40" : "border-primary/25",
      )}
      style={{
        zoom: z,
        bottom: (window.innerHeight - anchor.top + 4) / z,
        left: anchor.left / z,
        width: anchor.width / z,
      }}
      data-testid="sway-composer-hud"
    >
      {flagged ? (
        <div className="flex items-center gap-2">
          <ShieldAlert className="text-destructive size-4 shrink-0" />
          <span className="text-destructive flex-1 text-xs">
            {t("inbox.scam")}:{" "}
            {c.flags!.map((f) => t(`flag.${f}` as TranslationKey)).join(" · ")}
            <span className="text-muted-foreground block">
              {t("inbox.scamTip")}
            </span>
          </span>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 shrink-0 text-xs"
            onClick={() => toggle({ safe: true })}
          >
            <ShieldCheck /> {t("inbox.safe")}
          </Button>
        </div>
      ) : (
        <>
          {c.draft ? (
            <div className="flex items-start gap-2">
              <Sparkles className="text-primary mt-0.5 size-3.5 shrink-0" />
              <p className="line-clamp-3 flex-1 text-[15px] leading-snug">
                {c.draft.text}
              </p>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-1.5">
            {c.draft ? (
              <Button className="h-9 px-4 font-semibold" onClick={send}>
                <SendHorizontal className="rtl:rotate-180" /> {t("hud.send")}
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs"
                disabled={busy}
                onClick={() => void draft()}
              >
                <Sparkles className={cn(busy && "animate-pulse")} />
                {busy ? t("inbox.drafting") : t("inbox.draft")}
              </Button>
            )}
            {c.draft ? (
              <>
                <IconButton
                  label={t("inbox.regenerate")}
                  disabled={busy}
                  onClick={() => void draft()}
                >
                  <RefreshCw className={cn(busy && "animate-spin")} />
                </IconButton>
                <IconButton
                  label={t("inbox.dislike")}
                  disabled={busy}
                  onClick={() =>
                    void storage
                      .dislikeDraft(c.matchId, c.draft!.text)
                      .then(() => draft())
                  }
                >
                  <ThumbsDown />
                </IconButton>
              </>
            ) : null}

            {looksConfirmed(c) || c.date?.stage === "proposed" ? (
              <Button
                size="sm"
                variant={looksConfirmed(c) ? "default" : "outline"}
                className="h-8 text-xs"
                onClick={() => void storage.confirmDate(c.matchId)}
              >
                <CalendarCheck /> {t("inbox.confirmDate")}
              </Button>
            ) : c.date?.stage === "confirmed" ? (
              <span className="flex items-center gap-1 text-xs text-emerald-500">
                <CalendarCheck className="size-3.5" />{" "}
                {t("inbox.dateConfirmed")}
              </span>
            ) : dateReady(c) && c.draft?.kind !== "date" ? (
              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs"
                disabled={busy}
                onClick={() => void draft("date")}
              >
                <CalendarHeart /> {t("inbox.askOut")}
              </Button>
            ) : null}

            <IconButton
              className="ms-auto"
              label={c.excluded ? t("inbox.resumeChat") : t("inbox.pauseChat")}
              onClick={() => toggle({ excluded: !c.excluded })}
            >
              {c.excluded ? <BotOff /> : <Bot />}
            </IconButton>
          </div>

          {c.insight?.vibe ? (
            <p className="text-muted-foreground truncate text-xs">
              {c.insight.vibe}
              {c.insight.interests.length
                ? ` · ${c.insight.interests.slice(0, 3).join(", ")}`
                : ""}
            </p>
          ) : null}
          {failed ? (
            <p className="text-destructive text-xs">{t("ai.none")}</p>
          ) : null}
        </>
      )}
    </div>
  );
};

const IconButton = ({
  label,
  className,
  ...props
}: { label: string } & React.ComponentProps<typeof Button>) => (
  <Button
    size="icon"
    variant="ghost"
    className={cn("size-8", className)}
    aria-label={label}
    title={label}
    {...props}
  />
);
