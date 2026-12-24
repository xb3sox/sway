import { useMemo, useRef, useState, useSyncExternalStore } from "react";

import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";
import { Input } from "@workspace/ui-web/input";

import {
  EmptyState,
  HIT,
  Pill,
  Row,
  FilterChips,
  ago,
  flagText,
  lastLine,
  useNav,
} from "~/modules/yovlo/components/panel/kit";
import { openChat } from "~/modules/yovlo/components/panel/shared";
import { TRIAGE_ORDER, withTriage } from "~/modules/yovlo/lib/analyze";
import { actionFor, autoTargets } from "~/modules/yovlo/lib/auto-draft";
import {
  FILTERS,
  chatListStore,
  countByFilter,
  filterChats,
} from "~/modules/yovlo/lib/chat-list";
import { DATE_TONE, dateLabel } from "~/modules/yovlo/lib/dates-view";
import {
  useSiteConversations,
  useSettings,
  useT,
} from "~/modules/yovlo/lib/hooks";
import { chatsOf } from "~/modules/yovlo/lib/journey";
import { nextRowIndex, tabStopId } from "~/modules/yovlo/lib/list-keys";

import type { KeyboardEvent } from "react";
import type { Filter } from "~/modules/yovlo/lib/chat-list";
import type { Conversation } from "~/modules/yovlo/lib/storage";

/** Every chat, scams first, then whose turn it is. */
export const Chats = () => {
  const { t, locale } = useT();
  const nav = useNav();
  const { actions, autoTo } = useSettings();
  const raw = useSiteConversations();
  const { filter, query } = useSyncExternalStore(
    chatListStore.subscribe,
    chatListStore.get,
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  // The row the keyboard was last on: the list's one tab stop.
  const [active, setActive] = useState<string | null>(null);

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
          <Button size="sm" className={HIT} onClick={() => openChat()}>
            <Icons.ExternalLink /> {t("common.openTinder")}
          </Button>
        }
      />
    );
  }

  const counts = countByFilter(chats, query);
  const visible = filterChats(chats, { filter, query });
  const trimmed = query.trim();
  const clear = () => {
    chatListStore.set({ query: "" });
    inputRef.current?.focus();
  };
  const stop = tabStopId(
    visible.map((c) => c.matchId),
    active,
  );
  // Arrows, Home and End move between rows; Enter and Space stay the button's.
  const moveFocus = (e: KeyboardEvent<HTMLElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const rows = [
      ...(listRef.current?.querySelectorAll<HTMLElement>("button") ?? []),
    ];
    const next = nextRowIndex(
      e.key,
      rows.findIndex((r) => r === document.activeElement),
      rows.length,
    );
    const target = next === null ? undefined : rows[next];
    if (!target) return;
    e.preventDefault();
    target.focus();
  };
  // Who acts next here: YOVLO on its own, or the user. Null: nothing is due,
  // or a flagged chat, which says so itself.
  const whoActs = (c: Conversation) => {
    if (c.flags?.length) return null;
    if (c.excluded) return "own";
    const action = actionFor(c);
    if (!action) return null;
    return actions[action] === "auto" && autoTargets(c, autoTo)
      ? "auto"
      : "own";
  };

  // The same icon on nearly every row says nothing: when YOVLO handles most of
  // the list, one line says so and only the user's own chats are marked.
  const acting = visible.map(whoActs);
  const own = acting.filter((who) => who === "own").length;
  const auto = acting.filter((who) => who === "auto").length;
  const isMostlyHandled = auto > 1 && own < auto;
  const markOf = (c: Conversation) => {
    const who = whoActs(c);
    return who === (isMostlyHandled ? "own" : "auto") ? who : null;
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Icons.Search
          aria-hidden
          className="text-muted-foreground pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2"
        />
        <Input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => chatListStore.set({ query: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Escape" && query) {
              e.preventDefault();
              chatListStore.set({ query: "" });
            }
            // Down from the search goes into the list (not while an IME is composing).
            if (e.key === "ArrowDown" && !e.nativeEvent.isComposing)
              moveFocus(e);
          }}
          aria-label={t("chats.search")}
          placeholder={t("chats.searchPlaceholder")}
          autoComplete="off"
          enterKeyHint="search"
          className="bg-muted h-12 rounded-full ps-9 pe-11 [&::-webkit-search-cancel-button]:hidden"
        />
        {query ? (
          <button
            type="button"
            onClick={clear}
            aria-label={t("chats.clearSearch")}
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 absolute end-0 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-md outline-none focus-visible:ring-[3px]"
          >
            <Icons.X aria-hidden className="size-4" />
          </button>
        ) : null}
      </div>
      <FilterChips
        label={t("tab.chats")}
        value={filter}
        onChange={(f: Filter) => chatListStore.set({ filter: f })}
        options={(Object.keys(FILTERS) as Filter[])
          .filter((f) => f === "all" || f === filter || counts[f] > 0)
          .map((f) => ({
            value: f,
            danger: f === "scam",
            text: (
              <>
                {f === "scam" ? <Icons.ShieldAlert /> : null}
                {t(`chats.${f}`)}
                {f !== "all" ? (
                  <span className="tabular-nums opacity-70">{counts[f]}</span>
                ) : null}
              </>
            ),
          }))}
      />
      {isMostlyHandled ? (
        <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
          <Icons.Bot aria-hidden className="size-3.5 shrink-0" />
          {t(own ? "chats.mostHandled" : "chats.allHandled")}
        </p>
      ) : null}
      <p role="status" aria-live="polite" className="sr-only">
        {trimmed ? t("chats.results", { count: visible.length }) : ""}
      </p>
      {visible.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-6 text-center">
          <p className="text-muted-foreground max-w-full text-sm [overflow-wrap:anywhere]">
            {trimmed
              ? t("chats.noMatch", { query: trimmed })
              : t("chats.noMatchFilter")}
          </p>
          <Button
            size="sm"
            variant="outline"
            className={HIT}
            onClick={() => chatListStore.reset()}
          >
            {t("chats.resetSearch")}
          </Button>
        </div>
      ) : null}
      {visible.length ? (
        <ul
          ref={listRef}
          aria-label={t("tab.chats")}
          className="flex flex-col gap-2"
          onKeyDown={moveFocus}
        >
          {visible.map((c) => (
            <li key={c.matchId}>
              <Row
                // Clear of the bottom bar when the keyboard scrolls it into view.
                className="scroll-mt-4 scroll-mb-20"
                tabIndex={c.matchId === stop ? 0 : -1}
                onFocus={() => setActive(c.matchId)}
                matchId={c.matchId}
                name={c.name}
                photo={c.photo}
                flagged={Boolean(c.flags?.length)}
                title={
                  <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    <span className="min-w-[4ch] truncate">{c.name}</span>
                    <HandledBy mark={markOf(c)} />
                    {c.date ? (
                      <Pill tone={DATE_TONE[dateLabel(c.date)]}>
                        {dateLabel(c.date) === "confirmed" ? (
                          <Icons.CalendarCheck />
                        ) : (
                          <Icons.Clock />
                        )}{" "}
                        {t(`date.${dateLabel(c.date)}`)}
                      </Pill>
                    ) : null}
                  </span>
                }
                subtitle={
                  c.flags?.length
                    ? flagText(c, t)
                    : lastLine(c, t("common.you"))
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
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
};

/** Who answers in this chat, only where it differs from the rest. */
const HandledBy = ({ mark }: { mark: "own" | "auto" | null }) => {
  const { t } = useT();
  if (!mark) return null;
  const label = t(mark === "own" ? "chats.own" : "chat.autoBadge");
  const Icon = mark === "own" ? Icons.UserRound : Icons.Bot;
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className="text-primary shrink-0"
    >
      <Icon className="size-3.5" aria-hidden />
    </span>
  );
};
