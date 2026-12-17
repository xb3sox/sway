import { useMemo, useState } from "react";

import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import {
  EmptyState,
  Pill,
  Row,
  FilterChips,
  ago,
  flagText,
  lastLine,
  useNav,
} from "~/modules/sway/components/panel/kit";
import { openChat } from "~/modules/sway/components/panel/shared";
import { TRIAGE_ORDER, withTriage } from "~/modules/sway/lib/analyze";
import { actionFor } from "~/modules/sway/lib/auto-draft";
import {
  useSiteConversations,
  useSettings,
  useT,
} from "~/modules/sway/lib/hooks";
import { chatsOf } from "~/modules/sway/lib/journey";

import type { Conversation } from "~/modules/sway/lib/storage";

const FILTERS = {
  all: () => true,
  yourTurn: (c: Conversation) => c.triage?.category === "needs_reply",
  waiting: (c: Conversation) => c.triage?.category === "awaiting",
  quiet: (c: Conversation) =>
    c.triage?.category === "stale" || c.triage?.category === "dead",
  scam: (c: Conversation) => c.triage?.category === "flagged",
} as const;
type Filter = keyof typeof FILTERS;

/** Every chat, scams first, then whose turn it is. */
export const Chats = () => {
  const { t, locale } = useT();
  const nav = useNav();
  const { actions } = useSettings();
  const raw = useSiteConversations();
  const [filter, setFilter] = useState<Filter>("all");

  const chats = useMemo(
    () =>
      chatsOf(raw)
        .map((c) => withTriage(c))
        .sort(
          (a, b) =>
            TRIAGE_ORDER.indexOf(a.triage!.category) -
              TRIAGE_ORDER.indexOf(b.triage!.category) ||
            b.updatedAt - a.updatedAt,
        ),
    [raw],
  );

  if (!chats.length) {
    return (
      <EmptyState
        icon={<Icons.MessageCircle />}
        text={t("chats.empty")}
        action={
          <Button size="sm" onClick={() => openChat()}>
            <Icons.ExternalLink /> {t("common.openTinder")}
          </Button>
        }
      />
    );
  }

  const count = (f: Filter) => chats.filter(FILTERS[f]).length;
  const visible = chats.filter(FILTERS[filter]);
  // SWAY sends in this chat on its own (the action due here is set to auto).
  const handled = (c: Conversation) => {
    const action = actionFor(c);
    return (
      !c.excluded && !c.flags?.length && action && actions[action] === "auto"
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <FilterChips
        label={t("tab.chats")}
        value={filter}
        onChange={setFilter}
        options={(Object.keys(FILTERS) as Filter[])
          .filter((f) => f === "all" || f === filter || count(f) > 0)
          .map((f) => ({
            value: f,
            danger: f === "scam",
            text: (
              <>
                {f === "scam" ? <Icons.ShieldAlert /> : null}
                {t(`chats.${f}`)}
                {f !== "all" ? (
                  <span className="tabular-nums opacity-70">{count(f)}</span>
                ) : null}
              </>
            ),
          }))}
      />
      <div className="flex flex-col gap-2">
        {visible.map((c) => (
          <Row
            key={c.matchId}
            name={c.name}
            photo={c.photo}
            flagged={Boolean(c.flags?.length)}
            title={
              <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span className="min-w-[4ch] truncate">{c.name}</span>
                {handled(c) ? (
                  <span
                    role="img"
                    aria-label={t("chat.autoBadge")}
                    title={t("chat.autoBadge")}
                    className="text-primary shrink-0"
                  >
                    <Icons.Bot className="size-3.5" aria-hidden />
                  </span>
                ) : null}
                {c.date ? (
                  <Pill tone="success">
                    <Icons.CalendarCheck /> {t(`date.${c.date.stage}`)}
                  </Pill>
                ) : null}
              </span>
            }
            subtitle={
              c.flags?.length ? flagText(c, t) : lastLine(c, t("common.you"))
            }
            right={
              c.draft ? (
                <Pill tone="primary">
                  <Icons.Sparkles /> {t("chat.ready")}
                </Pill>
              ) : c.messages.at(-1)?.sentAt ? (
                <span className="text-muted-foreground text-xs tabular-nums">
                  {ago(Date.parse(c.messages.at(-1)!.sentAt!), locale)}
                </span>
              ) : null
            }
            onClick={() => nav.open({ screen: "chat", matchId: c.matchId })}
          />
        ))}
      </div>
    </div>
  );
};
