import {
  ArrowRight,
  BotOff,
  CalendarCheck,
  CalendarHeart,
  ExternalLink,
  PartyPopper,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Zap,
} from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TRIAGE_ORDER, withTriage } from "@/lib/analyze";
import { useAiOk, useConversations, useT } from "@/lib/hooks";
import { nextMove } from "@/lib/learn";
import { cn } from "@/lib/utils";

import { openChat } from "./shared";

import type { TranslationKey } from "@/lib/i18n";
import type { Conversation } from "@/lib/storage";

const FILTERS = ["all", "flagged", "needs_reply", "stale", "awaiting"] as const;

type Filter = (typeof FILTERS)[number];

/**
 * Control center, not a second inbox: what needs you, in priority order.
 * Tapping opens the chat in tinder, where SWAY's actions live.
 */
export const InboxTab = ({ onConnectAi }: { onConnectAi: () => void }) => {
  const { t } = useT();
  const aiOk = useAiOk();
  const conversations = useConversations();
  const [filter, setFilter] = useState<Filter>("all");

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
          <Button size="sm" variant="outline" onClick={() => openChat()}>
            <ExternalLink /> {t("inbox.openTinder")}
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

      <NextMove move={move} />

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

      <ul className="flex flex-col gap-1.5">
        {visible.map((c) => (
          <li key={c.matchId}>
            <ChatRow conversation={c} />
          </li>
        ))}
      </ul>
    </div>
  );
};

const MOVE_ICON = {
  confirm: CalendarCheck,
  send: Sparkles,
  date: CalendarHeart,
  reply: Sparkles,
  revive: RefreshCw,
};

const NextMove = ({ move }: { move: ReturnType<typeof nextMove> }) => {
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
      onClick={() => openChat(move.conversation.matchId)}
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
      <ExternalLink className="text-primary size-4 shrink-0" />
    </button>
  );
};

/** One line per chat: status at a glance; tap opens it in tinder. */
const ChatRow = ({ conversation: c }: { conversation: Conversation }) => {
  const { t } = useT();
  const flagged = Boolean(c.flags?.length);
  const last = c.messages.at(-1);

  return (
    <button
      type="button"
      onClick={() => openChat(c.matchId)}
      className={cn(
        "bg-card hover:bg-accent/50 focus-visible:ring-ring/50 flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-start outline-none focus-visible:ring-[3px]",
        flagged && "border-destructive/40",
      )}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-1.5 text-sm font-medium">
          <span className="truncate">{c.name}</span>
          {c.excluded ? (
            <BotOff className="text-muted-foreground size-3.5" />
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
            ? c.flags!.map((f) => t(`flag.${f}` as TranslationKey)).join(" · ")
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
  );
};
