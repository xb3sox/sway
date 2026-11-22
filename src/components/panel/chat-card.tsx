import {
  Bot,
  BotOff,
  CalendarCheck,
  CalendarHeart,
  ChevronDown,
  ExternalLink,
  RefreshCw,
  SendHorizontal,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
} from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { draftFor } from "@/lib/ai";
import { useT } from "@/lib/hooks";
import { dateReady, looksConfirmed } from "@/lib/learn";
import { storage } from "@/lib/storage";
import { cn } from "@/lib/utils";

import { openChat } from "./shared";

import type { DraftMode } from "@/lib/ai";
import type { TranslationKey } from "@/lib/i18n";
import type { MoveKind } from "@/lib/learn";
import type { Conversation } from "@/lib/storage";

/**
 * One chat, one primary action (Send / Invite / Confirm / Draft). The
 * chevron opens the draft to edit, redo, reject, ask out or pause.
 * Send opens the chat in tinder; the tinder tab sends it (sendTick).
 */
export const ChatCard = ({
  conversation: c,
  title,
  kind,
}: {
  conversation: Conversation;
  title?: string;
  kind?: MoveKind;
}) => {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const flagged = Boolean(c.flags?.length);
  const confirm = looksConfirmed(c) || c.date?.stage === "proposed";
  const wantsDate =
    (kind === "date" || dateReady(c)) && c.draft?.kind !== "date";
  const last = c.messages.at(-1);

  const draft = async (mode: DraftMode = "auto") => {
    setBusy(true);
    setFailed(false);
    try {
      const result = await draftFor(c, mode);
      if (result.text) {
        await storage.setDraft(
          c.matchId,
          result.text,
          c.messages.length,
          result.kind,
        );
        setOpen(true);
      } else setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  const send = async () => {
    if (!c.draft) return;
    await storage.setOutbox({
      matchId: c.matchId,
      text: c.draft.text,
      at: Date.now(),
    });
    openChat(c.matchId);
  };
  const patch = (p: Partial<Conversation>) =>
    void storage.updateConversation(c.matchId, (x) => ({ ...x, ...p }));

  const primary = flagged ? null : kind === "confirm" ||
    looksConfirmed(c) ? (
    <Button size="sm" onClick={() => void storage.confirmDate(c.matchId)}>
      <CalendarCheck /> {t("action.confirm")}
    </Button>
  ) : c.draft && !(kind === "date" && wantsDate) ? (
    <Button size="sm" onClick={() => void send()}>
      <SendHorizontal className="rtl:rotate-180" />
      {c.draft.kind === "date" ? t("action.invite") : t("action.send")}
    </Button>
  ) : (
    <Button
      size="sm"
      variant="secondary"
      disabled={busy}
      onClick={() => void draft(kind === "date" ? "date" : "auto")}
    >
      {kind === "date" ? (
        <CalendarHeart className={cn(busy && "animate-pulse")} />
      ) : (
        <Sparkles className={cn(busy && "animate-pulse")} />
      )}
      {busy
        ? t("inbox.drafting")
        : kind === "date"
          ? t("action.invite")
          : t("inbox.draft")}
    </Button>
  );

  return (
    <div
      className={cn(
        "bg-card rounded-xl border",
        flagged && "border-destructive/40",
      )}
    >
      <div className="flex items-center gap-3 px-3 py-2.5">
        <span
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
            flagged
              ? "bg-destructive/15 text-destructive"
              : "bg-primary/15 text-primary",
          )}
          aria-hidden
        >
          {flagged ? <ShieldAlert className="size-4" /> : c.name.slice(0, 1)}
        </span>

        <button
          type="button"
          className="flex min-w-0 flex-1 flex-col text-start"
          onClick={() => setOpen((o) => !o)}
        >
          <span className="flex items-center gap-1.5 truncate text-sm font-medium">
            {title ?? c.name}
            {c.excluded ? (
              <BotOff className="text-muted-foreground size-3.5 shrink-0" />
            ) : null}
            {c.date?.stage === "confirmed" ? (
              <CalendarCheck className="size-3.5 shrink-0 text-emerald-500" />
            ) : null}
          </span>
          <span
            className={cn(
              "truncate text-xs",
              flagged ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {flagged ? (
              c.flags!.map((f) => t(`flag.${f}` as TranslationKey)).join(" · ")
            ) : (
              <>
                {dateReady(c) ? (
                  <span className="font-medium text-emerald-500">
                    {t("tag.dateReady")} ·{" "}
                  </span>
                ) : null}
                {c.insight?.vibe ||
                  (last
                    ? `${last.role === "me" ? t("inbox.you") : ""}${last.content}`
                    : "")}
              </>
            )}
          </span>
        </button>

        {primary}
        <Button
          size="icon"
          variant="ghost"
          className="size-8 shrink-0"
          aria-expanded={open}
          aria-label={c.name}
          onClick={() => setOpen((o) => !o)}
        >
          <ChevronDown className={cn("transition-transform", open && "rotate-180")} />
        </Button>
      </div>

      {open ? (
        <div className="flex flex-col gap-2 border-t px-3 py-2.5">
          {flagged ? (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground text-xs">
                {t("inbox.scamTip")}
              </span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => patch({ safe: true, flags: [] })}
              >
                <ShieldCheck /> {t("inbox.safe")}
              </Button>
            </div>
          ) : (
            <>
              {c.draft ? (
                <textarea
                  key={c.draft.text}
                  defaultValue={c.draft.text}
                  rows={3}
                  aria-label={t("inbox.draft")}
                  className="border-input focus-visible:ring-ring/50 w-full resize-none rounded-lg border bg-transparent px-3 py-2 text-sm outline-none focus-visible:ring-[3px]"
                  // Blur fires before a Send click, so edits are what gets sent.
                  onBlur={(e) => {
                    const text = e.target.value.trim();
                    if (text && text !== c.draft?.text)
                      void storage.updateConversation(c.matchId, (x) =>
                        x.draft ? { ...x, draft: { ...x.draft, text } } : x,
                      );
                  }}
                />
              ) : null}
              {c.insight?.summary ? (
                <p className="text-muted-foreground text-xs">
                  {c.insight.summary}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-1.5">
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
                {wantsDate && kind !== "date" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void draft("date")}
                  >
                    <CalendarHeart /> {t("inbox.askOut")}
                  </Button>
                ) : null}
                {confirm && kind !== "confirm" && !looksConfirmed(c) ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void storage.confirmDate(c.matchId)}
                  >
                    <CalendarCheck /> {t("inbox.confirmDate")}
                  </Button>
                ) : null}
                <IconButton
                  className="ms-auto"
                  label={
                    c.excluded ? t("inbox.resumeChat") : t("inbox.pauseChat")
                  }
                  onClick={() => patch({ excluded: !c.excluded })}
                >
                  {c.excluded ? <BotOff /> : <Bot />}
                </IconButton>
                <IconButton
                  label={t("action.open")}
                  onClick={() => openChat(c.matchId)}
                >
                  <ExternalLink />
                </IconButton>
              </div>
            </>
          )}
          {failed ? (
            <p className="text-destructive text-xs">{t("ai.none")}</p>
          ) : null}
        </div>
      ) : null}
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
