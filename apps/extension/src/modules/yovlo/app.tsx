import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { cn } from "@workspace/ui";
import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { AutoHoldBar } from "~/modules/yovlo/components/panel/auto-hold";
import {
  AutoPausedBanner,
  CopilotOnlyNotice,
} from "~/modules/yovlo/components/panel/auto-paused";
import { Disclosure } from "~/modules/yovlo/components/panel/disclosure";
import { HIT, NavContext } from "~/modules/yovlo/components/panel/kit";
import { openChat } from "~/modules/yovlo/components/panel/shared";
import { SiteSwitcher } from "~/modules/yovlo/components/panel/sites";
import { ChatScreen } from "~/modules/yovlo/components/screens/chat";
import { Chats } from "~/modules/yovlo/components/screens/chats";
import { Dates } from "~/modules/yovlo/components/screens/dates";
import { FirstRun } from "~/modules/yovlo/components/screens/first-run";
import { Insights } from "~/modules/yovlo/components/screens/insights";
import { Matches } from "~/modules/yovlo/components/screens/matches";
import { PlanDate } from "~/modules/yovlo/components/screens/plan-date";
import { SettingsScreen } from "~/modules/yovlo/components/screens/settings";
import { Today } from "~/modules/yovlo/components/screens/today";
import { useAccount } from "~/modules/yovlo/lib/account";
import { AiNeedContext, useAiNeedState } from "~/modules/yovlo/lib/ai-need";
import { chatListStore } from "~/modules/yovlo/lib/chat-list";
import { needsDisclosure } from "~/modules/yovlo/lib/disclosure";
import { useFlagGuards } from "~/modules/yovlo/lib/flags";
import {
  useAiOk,
  useAutomation,
  useConversations,
  useLocaleMirror,
  useSettings,
  useT,
} from "~/modules/yovlo/lib/hooks";
import { BRAND } from "~/modules/yovlo/lib/i18n";
import { outboxOp } from "~/modules/yovlo/lib/outbox";
import { useSendStates } from "~/modules/yovlo/lib/send-state";
import { isSlotUnsure } from "~/modules/yovlo/lib/sends";
import { useCloudSync } from "~/modules/yovlo/lib/sync";
import {
  setPaused,
  useActivityTracking,
  useSelectorBrokenTracking,
} from "~/modules/yovlo/lib/telemetry";
import { forgetUnsent } from "~/modules/yovlo/lib/unsent";

import type { Detail, Nav, Tab } from "~/modules/yovlo/components/panel/kit";

/** A message that may be out: the open chat's, else the one holding up Send. */
const DeliveryCheck = ({ matchId }: { matchId?: string }) => {
  const { t } = useT();
  const { log, out } = useSendStates();
  const conversations = useConversations();
  const find = (id?: string) => conversations.find((c) => c.matchId === id);
  const open = find(matchId);
  const mine = open && out(open);
  const slot = log.outbox;
  const entry =
    open && mine?.state === "unsure"
      ? { matchId: open.matchId, text: mine.record.text }
      : slot && isSlotUnsure(log, find(slot.matchId))
        ? slot
        : null;
  if (!entry) return null;
  const chat = find(entry.matchId);
  return (
    <section className="bg-muted mb-4 grid gap-2 rounded-xl p-3 text-sm">
      <p role="status" className="break-words">
        {chat && (
          <strong>
            <bdi>{chat.name}</bdi>
            {" · "}
          </strong>
        )}
        {t("chat.status.unsure")}
      </p>
      <Button className="min-h-11" onClick={() => openChat(entry.matchId)}>
        <Icons.ExternalLink /> {t("common.openInTinder")}
      </Button>
      <Button
        className="min-h-11"
        variant="outline"
        onClick={() => {
          // This card goes away: keep the keyboard on the screen under it.
          document.querySelector<HTMLElement>(".yovlo-screen")?.focus();
          void outboxOp({
            kind: "checked",
            matchId: entry.matchId,
            text: entry.text,
          });
        }}
      >
        {t("chat.checked")}
      </Button>
    </section>
  );
};

/** How the screen on show arrived: picks its enter animation. */
type Arrival = "none" | "tab" | "forward" | "back";

const TABS = [
  ["today", Icons.Home],
  ["chats", Icons.MessagesSquare],
  ["dates", Icons.CalendarHeart],
] as const;

/** The shell: first run, or header + one screen + bottom navigation. */
export const App = () => {
  const { t, locale, rtl } = useT();
  useLocaleMirror();
  useFlagGuards();
  const account = useAccount();
  useCloudSync();
  useActivityTracking();
  useSelectorBrokenTracking();
  const settings = useSettings();
  const aiOk = useAiOk();
  const [tab, setTab] = useState<Tab>("today");
  const [stack, setStack] = useState<Detail[]>([]);
  const [arrival, setArrival] = useState<Arrival>("none");
  const detail = stack.at(-1) ?? null;
  // Scroll offsets of the screens under the open detail, and the one to restore.
  const scrolls = useRef<number[]>([]);
  const restore = useRef<number | null>(null);
  const retry = useRef(0);
  /** The match just left with Back: its row gets the keyboard focus again. */
  const cameFrom = useRef<string | null>(null);

  const nav = useMemo<Nav>(
    () => ({
      tab,
      detail,
      go: (next) => {
        scrolls.current = [];
        restore.current = null;
        cameFrom.current = null;
        cancelAnimationFrame(retry.current);
        setArrival("tab");
        setStack([]);
        setTab(next);
        window.scrollTo(0, 0);
      },
      open: (next) => {
        cancelAnimationFrame(retry.current);
        cameFrom.current = null;
        scrolls.current.push(window.scrollY);
        setArrival("forward");
        // Coming back to a chat is not a new "Write a reply" tap.
        setStack((s) => [
          ...s.map((d) => (d.screen === "chat" ? { ...d, write: false } : d)),
          next,
        ]);
        window.scrollTo(0, 0);
      },
      back: () => {
        restore.current = scrolls.current.pop() ?? null;
        cameFrom.current =
          detail && "matchId" in detail ? detail.matchId : null;
        setArrival("back");
        setStack((s) => s.slice(0, -1));
      },
    }),
    [tab, detail],
  );

  // After the revealed screen has rendered, put it back where it was.
  // The list loads a moment after it mounts, so keep trying for a few frames.
  useLayoutEffect(() => {
    const target = restore.current;
    if (target === null) return;
    restore.current = null;
    let tries = 30;
    let isThere = false;
    const step = () => {
      // Once there, leave scrolling to the user while the row still loads.
      if (!isThere) window.scrollTo(0, target);
      isThere ||= Math.abs(window.scrollY - target) <= 1;
      tries -= 1;
      const row =
        cameFrom.current &&
        document.querySelector<HTMLElement>(
          `[data-match="${CSS.escape(cameFrom.current)}"]`,
        );
      if (row) {
        cameFrom.current = null;
        row.focus({ preventScroll: true });
      }
      retry.current =
        tries > 0 && (cameFrom.current || !isThere)
          ? requestAnimationFrame(step)
          : 0;
    };
    step();
  });

  // Delete all data returns here without a reload: forget the chat search and
  // anything typed but not sent too.
  const { onboarded } = settings;
  useEffect(() => {
    if (onboarded) return;
    chatListStore.reset();
    forgetUnsent();
  }, [onboarded]);

  const screenKey = `${stack.length}:${
    detail
      ? `${detail.screen}${"matchId" in detail ? detail.matchId : ""}`
      : tab
  }`;

  const need = useAiNeedState(
    account,
    screenKey,
    // Today shows it once a draft has failed.
    detail !== null || tab === "matches" || (tab === "today" && aiOk === false),
  );

  // Each keyed screen mounts once per navigation, including consecutive pushes.
  const focusScreen = useCallback(
    (node: HTMLDivElement | null) => {
      if (arrival !== "none") node?.focus({ preventScroll: true });
    },
    [arrival],
  );

  return (
    <div
      dir={rtl ? "rtl" : "ltr"}
      lang={locale}
      className="bg-background text-foreground min-h-screen font-sans"
    >
      {!settings.onboarded ? (
        <FirstRun />
      ) : needsDisclosure(settings) ? (
        // What YOVLO reads changed (or was never accepted): ask again.
        <div className="flex min-h-screen flex-col px-5 py-5">
          <Disclosure />
        </div>
      ) : (
        <NavContext.Provider value={nav}>
          {detail ? null : (
            <header className="flex flex-wrap items-center gap-1 px-4 py-3">
              <Icons.LogoText aria-hidden className="h-9 w-20 shrink-0" />
              <span className="sr-only">{BRAND}</span>
              <SiteSwitcher />
              <HeaderControls />
              <Button
                size="icon"
                variant="ghost"
                className={cn(HIT, "size-10")}
                onClick={() => nav.open({ screen: "settings" })}
                aria-label={t("settings.title")}
                title={t("settings.title")}
              >
                <Icons.Settings />
              </Button>
            </header>
          )}

          <main className={cn("px-4 pb-24", detail && "pt-3")}>
            {/* Today has its own title; other destinations use their localized names. */}
            {!detail && tab !== "today" ? (
              <h1 className="mb-4 text-3xl leading-tight font-extrabold tracking-tight rtl:tracking-normal">
                {t(`tab.${tab}`)}
              </h1>
            ) : null}
            <AutoPausedBanner />
            <CopilotOnlyNotice />
            <DeliveryCheck
              matchId={
                detail && "matchId" in detail ? detail.matchId : undefined
              }
            />
            <AutoHoldBar />
            <div
              ref={focusScreen}
              tabIndex={-1}
              key={screenKey}
              data-arrival={arrival}
              className="yovlo-screen outline-none"
            >
              <AiNeedContext.Provider value={need}>
                {detail?.screen === "chat" ? (
                  <ChatScreen
                    key={detail.matchId}
                    matchId={detail.matchId}
                    write={detail.write}
                  />
                ) : detail?.screen === "plan" ? (
                  <PlanDate matchId={detail.matchId} retry={detail.retry} />
                ) : detail?.screen === "settings" ? (
                  <SettingsScreen initialTab={detail.tab} />
                ) : tab === "today" ? (
                  <Today />
                ) : tab === "matches" ? (
                  <Matches />
                ) : tab === "chats" ? (
                  <Chats />
                ) : tab === "dates" ? (
                  <Dates />
                ) : (
                  <Insights />
                )}
              </AiNeedContext.Provider>
            </div>
          </main>

          <nav
            aria-label={BRAND}
            className="bg-background/95 fixed inset-x-0 bottom-0 z-10 grid grid-cols-3 gap-1 border-t p-2 backdrop-blur"
          >
            {TABS.map(([value, Icon]) => {
              const on =
                !detail &&
                (tab === value ||
                  (value === "today" &&
                    (tab === "matches" || tab === "insights")));
              return (
                <button
                  key={value}
                  type="button"
                  aria-current={on ? "page" : undefined}
                  onClick={() => nav.go(value)}
                  className={cn(
                    "relative flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-xs wrap-anywhere transition-colors",
                    // The bar hangs from the line above the tabs.
                    on
                      ? "text-foreground before:bg-foreground font-extrabold before:absolute before:-top-2 before:h-[3px] before:w-10 before:rounded-b-[3px]"
                      : "text-muted-foreground hover:text-foreground font-semibold",
                  )}
                >
                  <Icon aria-hidden className="size-5" />
                  {t(`tab.${value}`)}
                </button>
              );
            })}
          </nav>
        </NavContext.Provider>
      )}
    </div>
  );
};

/** Pause / resume, shown while YOVLO acts by itself or is paused (Pause holds Send too). */
const HeaderControls = () => {
  const { t } = useT();
  const { actions } = useSettings();
  const { paused } = useAutomation();
  const automated = Object.values(actions).some((a) => a !== "off");
  const pauseLabel = paused ? t("status.resume") : t("status.pause");

  return (
    <div className="ms-auto flex items-center gap-1.5">
      {automated || paused ? (
        // Labelled, not a bare icon: the stop control for automation must be
        // obvious at a glance (visible system state, one tap to stop).
        <Button
          size="sm"
          variant={paused ? "default" : "outline"}
          className={cn(HIT, "h-9 gap-1.5 rounded-full px-3")}
          title={pauseLabel}
          onClick={() => void setPaused(!paused, "header")}
        >
          {paused ? <Icons.Play /> : <Icons.Pause />}
          {pauseLabel}
        </Button>
      ) : null}
    </div>
  );
};
