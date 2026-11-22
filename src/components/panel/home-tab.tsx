import {
  ArrowRight,
  Bot,
  CalendarHeart,
  Flame,
  Hand,
  MessageCircle,
  PartyPopper,
  Pause,
  Play,
  Send,
  TriangleAlert,
  X,
  Zap,
} from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { withTriage } from "@/lib/analyze";
import {
  useAiOk,
  useAutomation,
  useAutoSwipe,
  useConversations,
  useSettings,
  useStats,
  useT,
} from "@/lib/hooks";
import { nextMoves } from "@/lib/learn";
import { storage } from "@/lib/storage";
import { cn } from "@/lib/utils";

import { ChatCard } from "./chat-card";

import type { Mode } from "@/lib/storage";

const MODES = [
  ["manual", Hand],
  ["copilot", Zap],
  ["autopilot", Bot],
] as const;

/** Home: pick a mode, see what SWAY is doing, act on the next best moves. */
export const HomeTab = ({ onConnectAi }: { onConnectAi: () => void }) => {
  const { t } = useT();
  const aiOk = useAiOk();
  const conversations = useConversations();
  // Re-triage at render: ages move on even when no sync happened.
  const moves = useMemo(
    () => nextMoves(conversations.map((c) => withTriage(c))),
    [conversations],
  );

  return (
    <div className="flex flex-col gap-3">
      <ModeSwitch />
      <Status />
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

      <h2 className="text-muted-foreground mt-1 text-xs font-medium">
        {t("home.moves")}
      </h2>
      {moves.length ? (
        <ul className="flex flex-col gap-1.5">
          {moves.map((m) => (
            <li key={m.conversation.matchId}>
              <ChatCard
                conversation={m.conversation}
                kind={m.kind}
                title={t(`move.${m.kind}`, { name: m.conversation.name })}
              />
            </li>
          ))}
        </ul>
      ) : (
        <div className="text-muted-foreground flex items-center gap-2 rounded-xl border border-dashed px-3 py-2.5 text-sm">
          <PartyPopper className="size-4" />
          {conversations.length ? t("move.done") : t("inbox.empty")}
        </div>
      )}
    </div>
  );
};

/** Manual / Copilot / Autopilot. Autopilot sends + swipes: second tap to confirm. */
const ModeSwitch = () => {
  const { t } = useT();
  const { mode } = useSettings();
  const [confirm, setConfirm] = useState(false);

  const pick = (next: Mode) => {
    if (next === "autopilot" && mode !== "autopilot") return setConfirm(true);
    setConfirm(false);
    void storage.setSettings({ mode: next });
  };

  return (
    <div className="flex flex-col gap-2">
      <div
        role="radiogroup"
        aria-label={t("mode.label")}
        className="bg-muted grid grid-cols-3 gap-1 rounded-xl p-1"
      >
        {MODES.map(([m, Icon]) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            onClick={() => pick(m)}
            className={cn(
              "flex flex-col items-center gap-0.5 rounded-lg px-1 py-2 text-xs transition-colors",
              mode === m
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-4" />
            <span className="font-medium">{t(`mode.${m}`)}</span>
            <span className="text-[10px] leading-tight opacity-80">
              {t(`mode.${m}Desc`)}
            </span>
          </button>
        ))}
      </div>
      {confirm ? (
        <div className="bg-destructive/10 flex items-center justify-between gap-2 rounded-lg px-3 py-2">
          <span className="text-destructive flex items-center gap-1.5 text-xs">
            <TriangleAlert className="size-3.5 shrink-0" /> {t("auto.warn")}
          </span>
          <div className="flex gap-1">
            <Button
              size="icon"
              variant="ghost"
              className="size-7"
              onClick={() => setConfirm(false)}
              aria-label="Cancel"
            >
              <X />
            </Button>
            <Button
              size="sm"
              variant="destructive"
              className="h-7 text-xs"
              onClick={() => {
                setConfirm(false);
                // A new autopilot session: swipe counters start over.
                void storage.setAutoSwipe({
                  liked: 0,
                  passed: 0,
                  lastAction: null,
                  status: "idle",
                });
                void storage.setSettings({ mode: "autopilot" });
              }}
            >
              {t("auto.sendConfirm")}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
};

/** What SWAY is doing right now, a pause button, and four honest numbers. */
const Status = () => {
  const { t } = useT();
  const { mode } = useSettings();
  const { paused } = useAutomation();
  const swipe = useAutoSwipe();
  const stats = useStats();
  const conversations = useConversations();
  const running = mode !== "manual" && !paused;

  const numbers = [
    [Flame, swipe.liked + swipe.passed, t("stat.swiped")],
    [MessageCircle, conversations.length, t("stat.chats")],
    [Send, stats.draftsUsed, t("stat.sent")],
    [
      CalendarHeart,
      conversations.filter((c) => c.date?.stage === "confirmed").length,
      t("stat.dates"),
    ],
  ] as const;

  return (
    <div className="flex flex-col gap-3 rounded-xl border p-3">
      <div className="flex items-center gap-3">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-center gap-1.5 text-sm font-medium">
            <span
              className={cn(
                "size-2 rounded-full",
                running ? "bg-emerald-500" : "bg-muted-foreground",
              )}
            />
            {paused && mode !== "manual"
              ? t("status.paused")
              : t("status.active", { mode: t(`mode.${mode}`) })}
          </span>
          <span className="text-muted-foreground text-xs">
            {mode === "autopilot" && running && swipe.status !== "idle"
              ? `${t(`autoswipe.status.${swipe.status}`)}${swipe.lastAction ? ` · ${swipe.lastAction}` : ""}`
              : t(`status.${mode}Line`)}
          </span>
        </span>
        {mode !== "manual" ? (
          <Button
            size="icon"
            variant="outline"
            className="size-9 shrink-0"
            aria-label={paused ? t("status.resume") : t("status.pause")}
            title={paused ? t("status.resume") : t("status.pause")}
            onClick={() => void storage.setAutomation({ paused: !paused })}
          >
            {paused ? <Play /> : <Pause />}
          </Button>
        ) : null}
      </div>
      <div className="grid grid-cols-4 gap-1 text-center">
        {numbers.map(([Icon, n, label]) => (
          <div key={label} className="flex flex-col items-center gap-0.5">
            <span className="flex items-center gap-1 text-base font-semibold tabular-nums">
              <Icon className="text-primary size-3.5" /> {n}
            </span>
            <span className="text-muted-foreground text-[11px]">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
