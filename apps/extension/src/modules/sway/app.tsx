import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { ThemeMode, cn } from "@workspace/ui";
import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { StorageKey, useStorage } from "~/lib/storage";
import { AutoHoldBar } from "~/modules/sway/components/panel/auto-hold";
import { AutoPausedBanner } from "~/modules/sway/components/panel/auto-paused";
import { Disclosure } from "~/modules/sway/components/panel/disclosure";
import { HIT, NavContext } from "~/modules/sway/components/panel/kit";
import { Logo } from "~/modules/sway/components/panel/logo";
import { SiteSwitcher } from "~/modules/sway/components/panel/sites";
import { ChatScreen } from "~/modules/sway/components/screens/chat";
import { Chats } from "~/modules/sway/components/screens/chats";
import { Dates } from "~/modules/sway/components/screens/dates";
import { FirstRun } from "~/modules/sway/components/screens/first-run";
import { Insights } from "~/modules/sway/components/screens/insights";
import { Matches } from "~/modules/sway/components/screens/matches";
import { PlanDate } from "~/modules/sway/components/screens/plan-date";
import { SettingsScreen } from "~/modules/sway/components/screens/settings";
import { Today } from "~/modules/sway/components/screens/today";
import { useAccount } from "~/modules/sway/lib/account";
import { chatListStore } from "~/modules/sway/lib/chat-list";
import { needsDisclosure } from "~/modules/sway/lib/disclosure";
import { useFlagGuards } from "~/modules/sway/lib/flags";
import {
  useAutomation,
  useLocaleMirror,
  useSettings,
  useT,
} from "~/modules/sway/lib/hooks";
import { BRAND } from "~/modules/sway/lib/i18n";
import { useCloudSync } from "~/modules/sway/lib/sync";
import {
  setPaused,
  useActivityTracking,
  useSelectorBrokenTracking,
} from "~/modules/sway/lib/telemetry";

import type { Detail, Nav, Tab } from "~/modules/sway/components/panel/kit";

/** How the screen on show arrived: picks its enter animation. */
type Arrival = "none" | "tab" | "forward" | "back";

const TABS = [
  ["today", Icons.Home],
  ["matches", Icons.Heart],
  ["chats", Icons.MessagesSquare],
  ["dates", Icons.CalendarHeart],
  ["insights", Icons.BarChart3],
] as const;

/** The shell: first run, or header + one screen + bottom navigation. */
export const App = () => {
  const { t, locale, rtl } = useT();
  useLocaleMirror();
  useFlagGuards();
  useAccount();
  useCloudSync();
  useActivityTracking();
  useSelectorBrokenTracking();
  const settings = useSettings();
  const [tab, setTab] = useState<Tab>("today");
  const [stack, setStack] = useState<Detail[]>([]);
  const [arrival, setArrival] = useState<Arrival>("none");
  const detail = stack.at(-1) ?? null;
  // Scroll offsets of the screens under the open detail, and the one to restore.
  const scrolls = useRef<number[]>([]);
  const restore = useRef<number | null>(null);
  const retry = useRef(0);

  const nav = useMemo<Nav>(
    () => ({
      tab,
      detail,
      go: (next) => {
        scrolls.current = [];
        restore.current = null;
        cancelAnimationFrame(retry.current);
        setArrival("tab");
        setStack([]);
        setTab(next);
        window.scrollTo(0, 0);
      },
      open: (next) => {
        cancelAnimationFrame(retry.current);
        scrolls.current.push(window.scrollY);
        setArrival("forward");
        setStack((s) => [...s, next]);
        window.scrollTo(0, 0);
      },
      back: () => {
        restore.current = scrolls.current.pop() ?? null;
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
    const step = () => {
      window.scrollTo(0, target);
      tries -= 1;
      retry.current =
        tries > 0 && Math.abs(window.scrollY - target) > 1
          ? requestAnimationFrame(step)
          : 0;
    };
    step();
  });

  // Delete all data returns here without a reload: forget the chat search too.
  const { onboarded } = settings;
  useEffect(() => {
    if (!onboarded) chatListStore.reset();
  }, [onboarded]);

  const screenKey = `${stack.length}:${
    detail
      ? `${detail.screen}${"matchId" in detail ? detail.matchId : ""}`
      : tab
  }`;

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
            <header className="flex items-center gap-2 px-4 pt-4 pb-3">
              <Logo />
              <span className="text-base font-semibold tracking-tight max-[359px]:sr-only">
                {BRAND}
              </span>
              <span className="bg-primary/10 text-primary flex min-w-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs whitespace-nowrap">
                <Icons.Target className="size-3 shrink-0" aria-hidden />
                <span className="truncate">
                  {t(`intent.${settings.intent}`)}
                </span>
              </span>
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
            {/* Today has its own title; other tabs get one for screen readers. */}
            {!detail && tab !== "today" ? (
              <h1 className="sr-only">{t(`tab.${tab}`)}</h1>
            ) : null}
            <AutoPausedBanner />
            <AutoHoldBar />
            <div key={screenKey} data-arrival={arrival} className="sway-screen">
              {detail?.screen === "chat" ? (
                <ChatScreen key={detail.matchId} matchId={detail.matchId} />
              ) : detail?.screen === "plan" ? (
                <PlanDate matchId={detail.matchId} />
              ) : detail?.screen === "settings" ? (
                <SettingsScreen />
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
            </div>
          </main>

          <nav
            aria-label={BRAND}
            className="bg-background/95 fixed inset-x-0 bottom-0 grid h-16 grid-cols-5 border-t px-1 backdrop-blur"
          >
            {TABS.map(([value, Icon]) => {
              const on = !detail && tab === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-current={on ? "page" : undefined}
                  onClick={() => nav.go(value)}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors",
                    on
                      ? "text-primary"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span
                    className={cn(
                      "rounded-full px-3 py-0.5",
                      on && "bg-primary/10",
                    )}
                  >
                    <Icon className="size-5" />
                  </span>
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

/** Pause / resume (when SWAY acts by itself) and light / dark, beside ⚙️. */
const HeaderControls = () => {
  const { t } = useT();
  const { actions } = useSettings();
  const { paused } = useAutomation();
  const { data: theme, set: setTheme } = useStorage(StorageKey.THEME);
  const automated = Object.values(actions).some((a) => a !== "off");
  const isDark =
    theme.mode === ThemeMode.DARK ||
    (theme.mode === ThemeMode.SYSTEM &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);
  const pauseLabel = paused ? t("status.resume") : t("status.pause");
  const themeLabel = isDark ? t("theme.light") : t("theme.dark");

  return (
    <div className="ms-auto flex items-center gap-1.5">
      {automated ? (
        <Button
          size="icon"
          variant="ghost"
          className={cn(HIT, "size-10", paused && "text-primary")}
          aria-label={pauseLabel}
          title={pauseLabel}
          onClick={() => void setPaused(!paused, "header")}
        >
          {paused ? <Icons.Play /> : <Icons.Pause />}
        </Button>
      ) : null}
      <Button
        size="icon"
        variant="ghost"
        className={cn(HIT, "size-10")}
        aria-label={themeLabel}
        title={themeLabel}
        onClick={() =>
          setTheme({
            ...theme,
            mode: isDark ? ThemeMode.LIGHT : ThemeMode.DARK,
          })
        }
      >
        {isDark ? <Icons.Sun /> : <Icons.Moon />}
      </Button>
    </div>
  );
};
