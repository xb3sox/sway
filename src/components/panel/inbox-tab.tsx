import { Copy, RefreshCw, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { cn } from "@/lib/utils";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { draftReply, generateInsight } from "@/lib/ai";
import { TRIAGE_ORDER } from "@/lib/analyze";
import { useConversations, useGoal, useT } from "@/lib/hooks";
import { storage } from "@/lib/storage";

import type { Conversation, Goal, Insight, TriageCategory } from "@/lib/storage";

const FILTERS: Array<"all" | TriageCategory> = [
  "all",
  "needs_reply",
  "stale",
  "awaiting",
  "flagged",
];

/**
 * The AI-triaged inbox. SWAY drafts replies for every thread that needs
 * one — the panel shows the result; the user copies it into tinder and
 * sends. Tapping a row shows the AI profile of that match.
 */
export const InboxTab = () => {
  const { t } = useT();
  const goal = useGoal();
  const conversations = useConversations();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [selected, setSelected] = useState<string | null>(null);

  const triaged = useMemo(
    () =>
      [...conversations]
        .map((c) => ({
          ...c,
          triage: c.triage ?? {
            category: "awaiting" as TriageCategory,
            reason: "",
            at: 0,
          },
        }))
        .sort(
          (a, b) =>
            TRIAGE_ORDER.indexOf(a.triage.category) -
              TRIAGE_ORDER.indexOf(b.triage.category) ||
            b.updatedAt - a.updatedAt,
        ),
    [conversations],
  );

  const visible = triaged.filter(
    (c) => filter === "all" || c.triage.category === filter,
  );

  const counts = useMemo(() => {
    const map = new Map<TriageCategory | "all", number>();

    map.set("all", triaged.length);

    for (const c of triaged) {
      map.set(c.triage.category, (map.get(c.triage.category) ?? 0) + 1);
    }

    return map;
  }, [triaged]);

  const selectedConversation = triaged.find((c) => c.matchId === selected) ?? null;

  return (
    <div className="flex flex-col gap-3">
      <GoalCard goal={goal} />
      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <Button
            key={f}
            size="sm"
            variant={filter === f ? "default" : "outline"}
            className="h-7 px-2.5 text-xs"
            onClick={() => setFilter(f)}
          >
            {f === "all"
              ? t("inbox.filter.all")
              : t(`inbox.filter.${f}`)}
            <Badge variant="secondary" className="ml-1 px-1">
              {counts.get(f) ?? 0}
            </Badge>
          </Button>
        ))}
      </div>

      <ScrollArea className="h-[430px] pr-2">
        <div className="flex flex-col gap-2">
          {visible.length === 0 ? (
            <p className="text-muted-foreground p-4 text-center text-xs">
              {t("chats.empty")}
            </p>
          ) : (
            visible.map((conversation) => (
              <InboxRow
                key={conversation.matchId}
                conversation={conversation}
                open={selected === conversation.matchId}
                onToggle={() =>
                  setSelected(
                    selected === conversation.matchId
                      ? null
                      : conversation.matchId,
                  )
                }
              />
            ))
          )}
        </div>
      </ScrollArea>

      {selectedConversation ? (
        <MatchInsightCard conversation={selectedConversation} />
      ) : null}
    </div>
  );
};

const GoalCard = ({ goal }: { goal: Goal | null }) => {
  const { t } = useT();
  const [text, setText] = useState(goal?.text ?? "");
  const [target, setTarget] = useState(goal?.targetDates?.toString() ?? "2");
  const [deadline, setDeadline] = useState(goal?.deadline?.slice(0, 10) ?? "");

  const daysLeft = goal
    ? Math.max(
        0,
        Math.ceil((Date.parse(goal.deadline) - Date.now()) / 86_400_000),
      )
    : 0;

  const save = () => {
    if (!text.trim() || !deadline) {
      return;
    }

    void storage.setGoal({
      text: text.trim(),
      targetDates: Math.max(1, Number(target) || 1),
      deadline: new Date(deadline).toISOString(),
      createdAt: Date.now(),
    });
  };

  if (goal) {
    return (
      <Card className="border-primary/30">
        <CardHeader className="p-3 pb-1">
          <CardTitle className="text-sm">{t("today.goalTitle")}</CardTitle>
          <CardDescription>{goal.text}</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-between p-3 pt-0 text-xs">
          <span className="text-muted-foreground">
            {t("today.progress", {
              done: 0,
              target: goal.targetDates,
              days: daysLeft,
            })}
          </span>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-[10px]"
            onClick={() => storage.clearGoal()}
          >
            {t("today.clearGoal")}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="p-3 pb-2">
        <CardTitle className="text-sm">{t("today.goalTitle")}</CardTitle>
        <CardDescription>{t("today.noGoal")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 p-3 pt-0">
        <Input
          value={text}
          placeholder={t("today.goalPlaceholder")}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="flex gap-2">
          <div className="flex-1">
            <Label className="text-[10px]">{t("today.targetDates")}</Label>
            <Input
              type="number"
              min={1}
              value={target}
              onChange={(e) => setTarget(e.target.value)}
            />
          </div>
          <div className="flex-1">
            <Label className="text-[10px]">{t("today.deadline")}</Label>
            <Input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          </div>
        </div>
        <Button size="sm" onClick={save} disabled={!text.trim() || !deadline}>
          {t("today.setGoal")}
        </Button>
      </CardContent>
    </Card>
  );
};

const InboxRow = ({
  conversation,
  open,
  onToggle,
}: {
  conversation: Conversation & {
    triage: { category: TriageCategory; reason: string };
  };
  open: boolean;
  onToggle: () => void;
}) => {
  const { t } = useT();
  const [drafting, setDrafting] = useState(false);
  const [copied, setCopied] = useState(false);

  const last = conversation.messages.at(-1);
  const flagged = (conversation.flags?.length ?? 0) > 0;

  const draft = async () => {
    setDrafting(true);

    try {
      const reply = await draftReply({
        name: conversation.name,
        messages: conversation.messages,
      });

      await storage.setDraft(conversation.matchId, reply);
    } finally {
      setDrafting(false);
    }
  };

  return (
    <Card
      className={cn(
        open && "border-primary/40",
        "cursor-pointer",
      )}
      onClick={onToggle}
    >
      <CardHeader className="p-3 pb-1">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="truncate text-sm">
            {conversation.name}
          </CardTitle>
          <Badge
            variant={
              conversation.triage.category === "needs_reply"
                ? "default"
                : conversation.triage.category === "flagged"
                  ? "destructive"
                  : "secondary"
            }
          >
            {t(`inbox.filter.${conversation.triage.category}`)}
          </Badge>
        </div>
        <CardDescription className="line-clamp-1 text-xs">
          {last
            ? `${last.role === "me" ? "You: " : ""}${last.content}`
            : conversation.triage.reason}
        </CardDescription>
      </CardHeader>

      {open ? (
        <CardContent className="flex flex-col gap-2 pb-3">
          <p className="text-muted-foreground text-xs">
            {conversation.triage.reason}
          </p>

          {flagged ? (
            <p className="text-destructive text-xs">
              {t("inbox.filter.flagged")}: {conversation.flags?.join(", ")}
            </p>
          ) : null}

          {conversation.draft ? (
            <div className="bg-accent/60 flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5">
              <span className="truncate text-xs">
                “{conversation.draft.text}”
              </span>
              <Button
                size="sm"
                variant="outline"
                className="h-6 px-2 text-[10px]"
                onClick={(e) => {
                  e.stopPropagation();
                  void navigator.clipboard.writeText(conversation.draft!.text);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                <Copy className="size-3" />
                {copied ? t("chats.copied") : t("chats.copy")}
              </Button>
            </div>
          ) : conversation.triage.category === "needs_reply" ||
            conversation.triage.category === "stale" ? (
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs"
              disabled={drafting}
              onClick={(e) => {
                e.stopPropagation();
                void draft();
              }}
            >
              <RefreshCw className={drafting ? "animate-spin" : ""} />
              {drafting ? t("inbox.generatingDraft") : t("chats.generate")}
            </Button>
          ) : null}
        </CardContent>
      ) : null}
    </Card>
  );
};

const InsightBody = ({
  insight,
}: {
  insight: Insight;
}) => (
  <div className="bg-accent/40 flex flex-col gap-1.5 rounded-lg p-2.5 text-xs">
    <p>{insight.summary}</p>
    {insight.vibe ? (
      <p className="text-muted-foreground italic">{insight.vibe}</p>
    ) : null}
    {insight.interests.length > 0 ? (
      <div className="flex flex-wrap gap-1">
        {insight.interests.map((interest) => (
          <Badge key={interest} variant="secondary" className="px-1.5 text-[10px]">
            {interest}
          </Badge>
        ))}
      </div>
    ) : null}
    {insight.dateIdeas.length > 0 ? (
      <div>
        <p className="font-medium">Date ideas</p>
        <ul className="text-muted-foreground list-inside list-disc">
          {insight.dateIdeas.map((idea) => (
            <li key={idea}>{idea}</li>
          ))}
        </ul>
      </div>
    ) : null}
    {insight.redFlags.length > 0 ? (
      <p className="text-destructive">Red flags: {insight.redFlags.join(", ")}</p>
    ) : null}
  </div>
);

/** AI profile of the selected match, generated on open. */
const MatchInsightCard = ({
  conversation,
}: {
  conversation: Conversation;
}) => {
  const { t } = useT();
  const [insight, setInsight] = useState<Insight | null>(
    conversation.insight ?? null,
  );
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const generate = async () => {
    setLoading(true);
    setFailed(false);

    try {
      const result = await generateInsight({
        name: conversation.name,
        bio: conversation.messages
          .filter((m) => m.role === "them")
          .map((m) => m.content)
          .join("\n"),
        messages: conversation.messages,
      });

      if (result) {
        setInsight(result);
        await storage.setInsight(conversation.matchId, conversation.name, {
          ...result,
          at: Date.now(),
        });
      } else {
        setFailed(true);
      }
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setInsight(conversation.insight ?? null);
    setFailed(false);
  }, [conversation.matchId]);

  return (
    <Card>
      <CardHeader className="pb-1">
        <CardTitle className="flex items-center gap-1.5 text-sm">
          <Sparkles className="size-3.5" /> {t("inbox.insightTitle")}
        </CardTitle>
        {insight?.vibe ? (
          <CardDescription className="italic">{insight.vibe}</CardDescription>
        ) : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {insight ? (
          <>
            <p className="text-xs">{insight.summary}</p>
            {insight.interests.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {insight.interests.map((interest) => (
                  <Badge
                    key={interest}
                    variant="secondary"
                    className="px-1.5 text-[10px]"
                  >
                    {interest}
                  </Badge>
                ))}
              </div>
            ) : null}
            {insight.dateIdeas.length > 0 ? (
              <div className="text-xs">
                <p className="font-medium">Date ideas</p>
                <ul className="text-muted-foreground list-inside list-disc">
                  {insight.dateIdeas.map((idea) => (
                    <li key={idea}>{idea}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {insight.redFlags.length > 0 ? (
              <p className="text-destructive text-xs">
                Red flags: {insight.redFlags.join(", ")}
              </p>
            ) : null}
          </>
        ) : (
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-muted-foreground">
              {failed ? t("chats.noSuggestions") : ""}
            </span>
            <Button size="sm" variant="outline" onClick={() => void generate()}>
              <RefreshCw className="size-3" /> {t("inbox.generateInsight")}
            </Button>
          </div>
        )}
        {!insight && !failed ? (
          <p className="text-muted-foreground text-xs">
            {loading ? t("inbox.generatingDraft") : t("inbox.generateInsight") + " →"}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
};
