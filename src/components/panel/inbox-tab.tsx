import {
  ArrowRight,
  Bot,
  BotOff,
  CalendarCheck,
  CalendarHeart,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  PartyPopper,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { draftFor } from "@/lib/ai";
import { TRIAGE_ORDER, withTriage } from "@/lib/analyze";
import { useAiOk, useConversations, useT } from "@/lib/hooks";
import { dateReady, looksConfirmed, nextMove } from "@/lib/learn";
import { storage } from "@/lib/storage";
import { cn } from "@/lib/utils";

import type { DraftMode } from "@/lib/ai";
import type { TranslationKey } from "@/lib/i18n";
import type { Conversation } from "@/lib/storage";

const FILTERS = ["all", "flagged", "needs_reply", "stale", "awaiting"] as const;

type Filter = (typeof FILTERS)[number];

/** Triaged inbox: AI banner → next move → filters → threads. */
export const InboxTab = ({ onConnectAi }: { onConnectAi: () => void }) => {
  const { t } = useT();
  const aiOk = useAiOk();
  const conversations = useConversations();
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<string | null>(null);

  // Re-triage at render: ages move on even when no sync happened.
  const triaged = useMemo(
    () =>
      conversations
        .map((c) => withTriage(c))
        .sort(
          (a, b) =>
            TRIAGE_ORDER.indexOf(a.triage!.category) -
              TRIAGE_ORDER.indexOf(b.triage!.category) ||
            b.updatedAt - a.updatedAt,
        ),
    [conversations],
  );

  const count = (f: Filter) =>
    f === "all"
      ? triaged.length
      : triaged.filter((c) => c.triage!.category === f).length;
  const visible = triaged.filter(
    (c) => filter === "all" || c.triage!.category === filter,
  );
  const move = nextMove(triaged);

  if (triaged.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <p className="text-muted-foreground text-sm">{t("inbox.empty")}</p>
          <Button size="sm" variant="outline" asChild>
            <a
              href="https://tinder.com/app/messages"
              target="_blank"
              rel="noreferrer"
            >
              <ExternalLink /> {t("inbox.openTinder")}
            </a>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {aiOk === false ? (
        <button
          type="button"
          onClick={onConnectAi}
          className="bg-primary/10 text-primary flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium"
        >
          <span className="flex items-center gap-2">
            <Zap className="size-4" /> {t("ai.banner")}
          </span>
          <span className="flex items-center gap-1 text-xs">
            {t("ai.fix")} <ArrowRight className="size-3.5 rtl:rotate-180" />
          </span>
        </button>
      ) : null}

      <NextMove move={move} onOpen={(id) => setSelected(id)} />

      <ToggleGroup
        type="single"
        size="sm"
        value={filter}
        onValueChange={(v) => v && setFilter(v as Filter)}
        aria-label={t("tab.inbox")}
      >
        {FILTERS.filter((f) => f === "all" || f === filter || count(f) > 0).map(
          (f) => (
            <ToggleGroupItem key={f} value={f}>
              {f === "flagged" ? <ShieldAlert /> : null}
              {t(`inbox.filter.${f}`)}
              <span className="tabular-nums opacity-70">{count(f)}</span>
            </ToggleGroupItem>
          ),
        )}
      </ToggleGroup>

      <ul className="flex flex-col gap-2">
        {visible.map((c) => (
          <li key={c.matchId}>
            <InboxRow
              conversation={c}
              open={selected === c.matchId}
              onToggle={() =>
                setSelected(selected === c.matchId ? null : c.matchId)
              }
            />
          </li>
        ))}
      </ul>
    </div>
  );
};

const MOVE_ICON = {
  confirm: CalendarCheck,
  send: Copy,
  date: CalendarHeart,
  reply: Sparkles,
  revive: RefreshCw,
};

const NextMove = ({
  move,
  onOpen,
}: {
  move: ReturnType<typeof nextMove>;
  onOpen: (matchId: string) => void;
}) => {
  const { t } = useT();

  if (!move) {
    return (
      <div className="text-muted-foreground flex items-center gap-2 rounded-xl border border-dashed px-3 py-2.5 text-sm">
        <PartyPopper className="size-4" /> {t("move.done")}
      </div>
    );
  }

  const Icon = MOVE_ICON[move.kind];

  return (
    <button
      type="button"
      onClick={() => onOpen(move.conversation.matchId)}
      className="from-primary/20 to-primary/5 border-primary/30 flex items-center gap-3 rounded-xl border bg-gradient-to-br px-3 py-3 text-start"
    >
      <span className="bg-primary text-primary-foreground flex size-9 shrink-0 items-center justify-center rounded-full">
        <Icon className="size-4" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-muted-foreground text-xs">{t("move.title")}</span>
        <span className="truncate text-sm font-medium">
          {t(`move.${move.kind}`, { name: move.conversation.name })}
        </span>
      </span>
      <ArrowRight className="text-primary size-4 shrink-0 rtl:rotate-180" />
    </button>
  );
};

const InboxRow = ({
  conversation: c,
  open,
  onToggle,
}: {
  conversation: Conversation;
  open: boolean;
  onToggle: () => void;
}) => {
  const { t } = useT();
  const flagged = Boolean(c.flags?.length);
  const last = c.messages.at(-1);

  return (
    <Card
      className={cn(
        "gap-0 py-0 transition-colors",
        open && "border-primary/40",
        flagged && "border-destructive/40",
      )}
    >
      <button
        type="button"
        className="hover:bg-accent/50 focus-visible:ring-ring/50 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start outline-none focus-visible:ring-[3px]"
        aria-expanded={open}
        onClick={onToggle}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-center gap-1.5 text-sm font-medium">
            <span className="truncate">{c.name}</span>
            {c.excluded ? (
              <BotOff
                className="text-muted-foreground size-3.5"
                aria-label={t("inbox.resumeChat")}
              />
            ) : null}
            {c.date ? (
              <CalendarCheck
                className={cn(
                  "size-3.5",
                  c.date.stage === "confirmed"
                    ? "text-emerald-500"
                    : "text-primary",
                )}
              />
            ) : null}
          </span>
          <span
            className={cn(
              "line-clamp-1 text-xs",
              flagged ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {flagged
              ? c
                  .flags!.map((f) => t(`flag.${f}` as TranslationKey))
                  .join(" · ")
              : last
                ? `${last.role === "me" ? t("inbox.you") : ""}${last.content}`
                : t("move.reply", { name: c.name })}
          </span>
        </span>
        {flagged ? (
          <ShieldAlert
            className="text-destructive size-4 shrink-0"
            aria-label={t("inbox.scam")}
          />
        ) : c.draft ? (
          <Sparkles
            className="text-primary size-4 shrink-0"
            aria-label={t("inbox.draftReady")}
          />
        ) : null}
      </button>

      {open ? <RowDetail conversation={c} /> : null}
    </Card>
  );
};

const RowDetail = ({ conversation: c }: { conversation: Conversation }) => {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [text, setText] = useState(c.draft?.text ?? "");
  const flagged = Boolean(c.flags?.length);

  useEffect(() => setText(c.draft?.text ?? ""), [c.draft?.text]);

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

  const copy = async () => {
    await navigator.clipboard.writeText(text);
    await storage.markDraftUsed(c.matchId);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  if (flagged) {
    return (
      <CardContent className="flex flex-col gap-2 border-t px-3 py-2.5">
        <p className="text-muted-foreground text-xs">{t("inbox.scamTip")}</p>
        <Button
          size="sm"
          variant="ghost"
          className="h-7 self-end text-xs"
          onClick={() =>
            void storage.updateConversation(c.matchId, (x) => ({
              ...x,
              safe: true,
            }))
          }
        >
          <ShieldCheck /> {t("inbox.safe")}
        </Button>
      </CardContent>
    );
  }

  return (
    <CardContent className="flex flex-col gap-2.5 border-t px-3 py-3">
      {c.draft ? (
        <div className="flex flex-col gap-2">
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={2}
            className="min-h-0 resize-none text-sm"
            aria-label={t("inbox.draftReady")}
          />
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              className="h-8 flex-1"
              onClick={() => void copy()}
              disabled={!text.trim()}
            >
              {copied ? <Check /> : <Copy />}{" "}
              {copied ? t("inbox.copied") : t("inbox.copy")}
            </Button>
            <Button
              size="icon"
              variant="outline"
              className="size-8"
              disabled={busy}
              onClick={() => void draft()}
              aria-label={t("inbox.regenerate")}
              title={t("inbox.regenerate")}
            >
              <RefreshCw className={cn(busy && "animate-spin")} />
            </Button>
            <Button
              size="icon"
              variant="outline"
              className="size-8"
              disabled={busy}
              // Learn from the correction, then try again.
              onClick={() =>
                void storage
                  .dislikeDraft(c.matchId, c.draft!.text)
                  .then(() => draft())
              }
              aria-label={t("inbox.dislike")}
              title={t("inbox.dislike")}
            >
              <ThumbsDown />
            </Button>
          </div>
        </div>
      ) : c.triage?.category !== "dead" ? (
        <Button
          size="sm"
          variant="outline"
          className="h-8"
          disabled={busy}
          onClick={() => void draft()}
        >
          <Sparkles className={cn(busy && "animate-pulse")} />
          {busy ? t("inbox.drafting") : t("inbox.draft")}
        </Button>
      ) : null}

      <div className="flex flex-wrap items-center gap-1.5">
        {looksConfirmed(c) || c.date?.stage === "proposed" ? (
          <Button
            size="sm"
            variant={looksConfirmed(c) ? "default" : "outline"}
            className="h-7 text-xs"
            onClick={() => void storage.confirmDate(c.matchId)}
          >
            <CalendarCheck /> {t("inbox.confirmDate")}
          </Button>
        ) : c.date?.stage === "confirmed" ? (
          <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <CalendarCheck /> {t("inbox.dateConfirmed")}
          </Badge>
        ) : dateReady(c) && c.draft?.kind !== "date" ? (
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs"
            disabled={busy}
            onClick={() => void draft("date")}
          >
            <CalendarHeart /> {t("inbox.askOut")}
          </Button>
        ) : null}
        <Button
          size="sm"
          variant="ghost"
          className="text-muted-foreground ms-auto h-7 text-xs"
          onClick={() =>
            void storage.updateConversation(c.matchId, (x) => ({
              ...x,
              excluded: !x.excluded,
            }))
          }
        >
          {c.excluded ? <BotOff /> : <Bot />}
          {c.excluded ? t("inbox.resumeChat") : t("inbox.pauseChat")}
        </Button>
      </div>

      {c.insight ? (
        <Collapsible>
          <CollapsibleTrigger className="text-muted-foreground hover:text-foreground flex w-full items-center justify-between text-xs font-medium [&[data-state=open]>svg]:rotate-180">
            <span>
              {t("insight.title")}
              {c.insight.vibe ? (
                <span className="text-primary"> · {c.insight.vibe}</span>
              ) : null}
            </span>
            <ChevronDown className="size-3.5 transition-transform" />
          </CollapsibleTrigger>
          <CollapsibleContent className="flex flex-col gap-2 pt-2 text-xs">
            <p className="leading-relaxed">{c.insight.summary}</p>
            {c.insight.interests.length ? (
              <div className="flex flex-wrap gap-1">
                {c.insight.interests.map((i) => (
                  <Badge key={i} variant="secondary">
                    {i}
                  </Badge>
                ))}
              </div>
            ) : null}
            {c.insight.dateIdeas.length ? (
              <p className="text-muted-foreground">
                <CalendarHeart className="me-1 inline size-3.5" />
                {c.insight.dateIdeas.join(" · ")}
              </p>
            ) : null}
            {c.insight.redFlags.length ? (
              <p className="text-destructive">
                {t("insight.redFlags")}: {c.insight.redFlags.join(", ")}
              </p>
            ) : null}
          </CollapsibleContent>
        </Collapsible>
      ) : null}

      {failed ? (
        <p className="text-destructive text-xs" role="alert">
          {t("ai.none")}
        </p>
      ) : null}
    </CardContent>
  );
};
