import {
  Check,
  Copy,
  ExternalLink,
  Minus,
  Plus,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { draftFor, generateInsight } from "@/lib/ai";
import { TRIAGE_ORDER, withTriage } from "@/lib/analyze";
import { useConversations, useGoal, useT } from "@/lib/hooks";
import { storage } from "@/lib/storage";
import { cn } from "@/lib/utils";

import type { Conversation, Goal, TriageCategory } from "@/lib/storage";

const FILTERS = ["all", "needs_reply", "stale", "awaiting", "flagged"] as const;

type Filter = (typeof FILTERS)[number];

/**
 * The triaged inbox: one row per thread, sorted by the next action.
 * Opening a row shows the draft (copy / regenerate) and the AI profile.
 */
export const InboxTab = () => {
  const { t } = useT();
  const goal = useGoal();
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

  return (
    <div className="flex flex-col gap-3">
      <GoalCard goal={goal} />

      {triaged.length > 0 ? (
        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label={t("inbox.title")}
        >
          {FILTERS.filter(
            (f) => f === "all" || f === filter || count(f) > 0,
          ).map((f) => (
            <Button
              key={f}
              size="sm"
              variant={filter === f ? "default" : "outline"}
              className="h-7 gap-1 px-2.5 text-xs"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
            >
              {t(`inbox.filter.${f}`)}
              <span className="opacity-70 tabular-nums">{count(f)}</span>
            </Button>
          ))}
        </div>
      ) : null}

      {visible.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
            <p className="text-muted-foreground text-sm">
              {triaged.length === 0 ? t("inbox.empty") : t("inbox.emptyFilter")}
            </p>
            {triaged.length === 0 ? (
              <Button size="sm" variant="outline" asChild>
                <a
                  href="https://tinder.com/app/messages"
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLink /> {t("inbox.openTinder")}
                </a>
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : (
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
      )}
    </div>
  );
};

const daysLeft = (goal: Goal) =>
  Math.max(0, Math.ceil((Date.parse(goal.deadline) - Date.now()) / 86_400_000));

const GoalCard = ({ goal }: { goal: Goal | null }) => {
  const { t } = useT();
  const [text, setText] = useState("");
  const [target, setTarget] = useState("2");
  const [deadline, setDeadline] = useState("");
  const [editing, setEditing] = useState(false);

  if (goal) {
    const done = goal.datesDone ?? 0;
    const bump = (by: number) =>
      void storage.setGoal({ ...goal, datesDone: Math.max(0, done + by) });

    return (
      <Card className="border-primary/30 gap-2 py-3">
        <CardHeader className="px-3">
          <CardDescription className="text-xs">
            {t("goal.title")}
          </CardDescription>
          <CardTitle className="text-sm leading-snug">{goal.text}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 px-3">
          <div
            className="bg-muted h-1.5 overflow-hidden rounded-full"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={goal.targetDates}
            aria-valuenow={done}
          >
            <div
              className="bg-primary h-full rounded-full transition-[width]"
              style={{
                width: `${Math.min(100, (done / goal.targetDates) * 100)}%`,
              }}
            />
          </div>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-muted-foreground tabular-nums">
              {t("goal.progress", {
                done,
                target: goal.targetDates,
                days: daysLeft(goal),
              })}
            </span>
            <div className="flex items-center gap-1">
              <Button
                size="icon"
                variant="outline"
                className="size-6"
                aria-label={t("goal.less")}
                onClick={() => bump(-1)}
                disabled={done === 0}
              >
                <Minus />
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-6 px-2 text-xs"
                onClick={() => bump(1)}
              >
                <Plus /> {t("goal.addDate")}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-6 px-2 text-xs"
                onClick={() => void storage.clearGoal()}
              >
                {t("goal.clear")}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  const valid = text.trim() && deadline;

  if (!editing) {
    return (
      <Button
        variant="outline"
        className="text-muted-foreground h-9 justify-start border-dashed text-xs"
        onClick={() => setEditing(true)}
      >
        <Plus /> {t("goal.none")}
      </Button>
    );
  }

  return (
    <Card className="gap-2 py-3">
      <CardHeader className="px-3">
        <CardTitle className="text-sm">{t("goal.title")}</CardTitle>
        <CardDescription className="text-xs">{t("goal.none")}</CardDescription>
      </CardHeader>
      <CardContent className="px-3">
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!valid) return;
            void storage.setGoal({
              text: text.trim(),
              targetDates: Math.max(1, Number(target) || 1),
              datesDone: 0,
              deadline: new Date(deadline).toISOString(),
              createdAt: Date.now(),
            });
          }}
        >
          <Input
            aria-label={t("goal.title")}
            value={text}
            placeholder={t("goal.placeholder")}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="flex gap-2">
            <div className="flex flex-1 flex-col gap-1">
              <Label htmlFor="goal-target" className="text-xs">
                {t("goal.target")}
              </Label>
              <Input
                id="goal-target"
                type="number"
                min={1}
                value={target}
                onChange={(e) => setTarget(e.target.value)}
              />
            </div>
            <div className="flex flex-1 flex-col gap-1">
              <Label htmlFor="goal-deadline" className="text-xs">
                {t("goal.deadline")}
              </Label>
              <Input
                id="goal-deadline"
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </div>
          </div>
          <Button size="sm" type="submit" disabled={!valid}>
            {t("goal.set")}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
};

const BADGE: Record<
  TriageCategory,
  "default" | "secondary" | "destructive" | "outline"
> = {
  needs_reply: "default",
  stale: "outline",
  awaiting: "secondary",
  dead: "secondary",
  flagged: "destructive",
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
  const category = c.triage!.category;
  const last = c.messages.at(-1);

  return (
    <Card
      className={cn(
        "gap-0 py-0 transition-colors",
        open && "border-primary/40",
      )}
    >
      <button
        type="button"
        className="hover:bg-accent/50 focus-visible:ring-ring/50 flex w-full flex-col gap-1 rounded-xl px-3 py-2.5 text-start outline-none focus-visible:ring-[3px]"
        aria-expanded={open}
        onClick={onToggle}
      >
        <span className="flex w-full items-center justify-between gap-2">
          <span className="truncate text-sm font-medium">{c.name}</span>
          <span className="flex shrink-0 items-center gap-1.5">
            {c.draft ? (
              <Sparkles
                className="text-primary size-3.5"
                aria-label={t("inbox.draftReady")}
              />
            ) : null}
            <Badge variant={BADGE[category]}>
              {t(`inbox.filter.${category}`)}
            </Badge>
          </span>
        </span>
        <span className="text-muted-foreground line-clamp-1 text-xs">
          {last
            ? `${last.role === "me" ? t("inbox.you") : ""}${last.content}`
            : c.triage!.reason}
        </span>
      </button>

      {open ? <RowDetail conversation={c} /> : null}
    </Card>
  );
};

const RowDetail = ({ conversation: c }: { conversation: Conversation }) => {
  const { t } = useT();
  const [busy, setBusy] = useState<"draft" | "insight" | null>(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const flagged = Boolean(c.flags?.length);

  const run = async (kind: "draft" | "insight") => {
    setBusy(kind);
    setFailed(false);

    try {
      if (kind === "draft") {
        const text = await draftFor(c);
        if (text) await storage.setDraft(c.matchId, text, c.messages.length);
        else setFailed(true);
      } else {
        const insight = await generateInsight(c);
        if (insight)
          await storage.updateConversation(c.matchId, (x) => ({
            ...x,
            insight,
          }));
        else setFailed(true);
      }
    } finally {
      setBusy(null);
    }
  };

  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <CardContent className="flex flex-col gap-3 border-t px-3 py-3">
      {c.messages.length > 0 ? (
        <p className="text-muted-foreground text-xs">{c.triage!.reason}</p>
      ) : null}

      {flagged ? (
        <p className="bg-destructive/10 text-destructive rounded-md px-2.5 py-1.5 text-xs">
          {t("inbox.flaggedNote", { flags: c.flags!.join(", ") })}
        </p>
      ) : null}

      {!flagged && c.draft ? (
        <div className="bg-accent/60 flex flex-col gap-2 rounded-lg p-2.5">
          <p className="text-sm leading-snug">{c.draft.text}</p>
          <div className="flex gap-1.5">
            <Button
              size="sm"
              className="h-7 text-xs"
              onClick={() => void copy(c.draft!.text)}
            >
              {copied ? <Check /> : <Copy />}{" "}
              {copied ? t("inbox.copied") : t("inbox.copy")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs"
              disabled={busy !== null}
              onClick={() => void run("draft")}
            >
              <RefreshCw className={cn(busy === "draft" && "animate-spin")} />{" "}
              {t("inbox.regenerate")}
            </Button>
          </div>
        </div>
      ) : !flagged && c.triage!.category !== "dead" ? (
        <Button
          size="sm"
          variant="outline"
          className="h-8 text-xs"
          disabled={busy !== null}
          onClick={() => void run("draft")}
        >
          <Sparkles className={cn(busy === "draft" && "animate-pulse")} />
          {busy === "draft" ? t("inbox.drafting") : t("inbox.draft")}
        </Button>
      ) : null}

      {c.messages.length > 0 ? (
        <section
          className="flex flex-col gap-2"
          aria-label={t("insight.title")}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold">{t("insight.title")}</h3>
            <Button
              size="sm"
              variant="ghost"
              className="h-6 px-2 text-xs"
              disabled={busy !== null}
              onClick={() => void run("insight")}
            >
              <RefreshCw className={cn(busy === "insight" && "animate-spin")} />
              {c.insight ? t("insight.refresh") : t("insight.generate")}
            </Button>
          </div>
          {c.insight ? (
            <div className="flex flex-col gap-2 text-xs">
              {c.insight.vibe ? (
                <p className="text-primary font-medium">{c.insight.vibe}</p>
              ) : null}
              <p className="leading-relaxed">{c.insight.summary}</p>
              {c.insight.interests.length > 0 ? (
                <div className="flex flex-wrap gap-1">
                  {c.insight.interests.map((interest) => (
                    <Badge key={interest} variant="secondary">
                      {interest}
                    </Badge>
                  ))}
                </div>
              ) : null}
              {c.insight.dateIdeas.length > 0 ? (
                <div>
                  <p className="font-medium">{t("insight.dateIdeas")}</p>
                  <ul className="text-muted-foreground list-inside list-disc">
                    {c.insight.dateIdeas.map((idea) => (
                      <li key={idea}>{idea}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {c.insight.redFlags.length > 0 ? (
                <p className="text-destructive">
                  {t("insight.redFlags")}: {c.insight.redFlags.join(", ")}
                </p>
              ) : null}
            </div>
          ) : (
            <p className="text-muted-foreground text-xs">{t("insight.hint")}</p>
          )}
        </section>
      ) : null}

      {failed ? (
        <p className="text-destructive text-xs" role="alert">
          {t("ai.none")}
        </p>
      ) : null}
    </CardContent>
  );
};
