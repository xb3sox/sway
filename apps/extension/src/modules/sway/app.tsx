import { useMemo, useState } from "react";

import { cn } from "@workspace/ui";
import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { NavContext } from "~/modules/sway/components/panel/kit";
import { daysLeft } from "~/modules/sway/components/panel/shared";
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
import { useFlagGuards } from "~/modules/sway/lib/flags";
import {
  useGoal,
  useLocaleMirror,
  useSettings,
  useT,
} from "~/modules/sway/lib/hooks";
import { BRAND } from "~/modules/sway/lib/i18n";
import { useCloudSync } from "~/modules/sway/lib/sync";
import { useActivityTracking } from "~/modules/sway/lib/telemetry";

import type { Detail, Nav, Tab } from "~/modules/sway/components/panel/kit";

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
  const settings = useSettings();
  const goal = useGoal();
  const [tab, setTab] = useState<Tab>("today");
  const [stack, setStack] = useState<Detail[]>([]);
  const detail = stack.at(-1) ?? null;

  const nav = useMemo<Nav>(
    () => ({
      tab,
      detail,
      go: (next) => {
        setStack([]);
        setTab(next);
        window.scrollTo(0, 0);
      },
      open: (next) => {
        setStack((s) => [...s, next]);
        window.scrollTo(0, 0);
      },
      back: () => setStack((s) => s.slice(0, -1)),
    }),
    [tab, detail],
  );

  return (
    <div
      dir={rtl ? "rtl" : "ltr"}
      lang={locale}
      className="bg-background text-foreground min-h-screen font-sans"
    >
      {!settings.onboarded ? (
        <FirstRun />
      ) : (
        <NavContext.Provider value={nav}>
          {detail ? null : (
            <header className="flex items-center gap-2 px-4 pt-4 pb-3">
              <Icons.Heart
                className="text-primary size-5 fill-current"
                aria-hidden
              />
              <span className="text-base font-semibold tracking-tight">
                {BRAND}
              </span>
              {goal ? (
                <span className="bg-primary/15 text-primary flex items-center gap-1 rounded-full px-2 py-0.5 text-xs tabular-nums">
                  <Icons.Target className="size-3" />
                  {t("goal.progress", {
                    done: goal.datesDone ?? 0,
                    target: goal.targetDates,
                    days: daysLeft(goal.deadline),
                  })}
                </span>
              ) : null}
              <Button
                size="icon"
                variant="ghost"
                className="ms-auto size-10"
                onClick={() => nav.open({ screen: "settings" })}
                aria-label={t("settings.title")}
                title={t("settings.title")}
              >
                <Icons.Settings />
              </Button>
            </header>
          )}

          <main className={cn("px-4 pb-24", detail && "pt-3")}>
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
          </main>

          <nav
            aria-label="Sway"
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
                    "flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                    on
                      ? "text-primary"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span
                    className={cn(
                      "rounded-full px-3 py-0.5",
                      on && "bg-primary/15",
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
