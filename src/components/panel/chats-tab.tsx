import { ExternalLink, ShieldAlert } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TRIAGE_ORDER, withTriage } from "@/lib/analyze";
import { useConversations, useT } from "@/lib/hooks";

import { ChatCard } from "./chat-card";
import { openChat } from "./shared";

const FILTERS = ["all", "flagged", "needs_reply", "stale"] as const;

type Filter = (typeof FILTERS)[number];

/** Every synced chat, scams first; each card carries its own actions. */
export const ChatsTab = () => {
  const { t } = useT();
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

  if (triaged.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed py-10 text-center">
        <p className="text-muted-foreground text-sm">{t("inbox.empty")}</p>
        <Button size="sm" variant="outline" onClick={() => openChat()}>
          <ExternalLink /> {t("inbox.openTinder")}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <ToggleGroup
        type="single"
        size="sm"
        value={filter}
        onValueChange={(v) => v && setFilter(v as Filter)}
        aria-label={t("tab.chats")}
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
            <ChatCard conversation={c} />
          </li>
        ))}
      </ul>
    </div>
  );
};
