import { Home, MessagesSquare, Target, User } from "lucide-react";
import { useState } from "react";

import { ChatsTab } from "@/components/panel/chats-tab";
import { HomeTab } from "@/components/panel/home-tab";
import { MeTab } from "@/components/panel/me-tab";
import { Onboarding } from "@/components/panel/onboarding";
import { daysLeft } from "@/components/panel/shared";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useGoal, useSettings, useT } from "@/lib/hooks";
import { storage } from "@/lib/storage";

const TABS = [
  ["home", Home],
  ["chats", MessagesSquare],
  ["me", User],
] as const;

/** The control center: header, three tabs, bottom navigation. */
export const App = () => {
  const { t, locale, rtl } = useT();
  const settings = useSettings();
  const goal = useGoal();
  const [tab, setTab] = useState("home");

  return (
    <div
      dir={rtl ? "rtl" : "ltr"}
      lang={locale}
      className="bg-background text-foreground min-h-screen"
    >
      {!settings.onboarded ? (
        <Onboarding />
      ) : (
        <Tabs value={tab} onValueChange={setTab} className="gap-0">
          <header className="flex items-center gap-2 px-4 pt-4 pb-3">
            <h1 className="text-primary text-base font-semibold tracking-tight">
              SWAY
            </h1>
            {goal ? (
              <button
                type="button"
                onClick={() => setTab("me")}
                className="bg-primary/10 text-primary flex items-center gap-1 rounded-full px-2 py-0.5 text-xs tabular-nums"
              >
                <Target className="size-3" />
                {t("goal.progress", {
                  done: goal.datesDone ?? 0,
                  target: goal.targetDates,
                  days: daysLeft(goal.deadline),
                })}
              </button>
            ) : null}
            <Button
              size="sm"
              variant="ghost"
              className="ms-auto h-7 px-2 text-xs"
              onClick={() =>
                void storage.setSettings({
                  locale: locale === "ar" ? "en" : "ar",
                })
              }
              aria-label="Language / اللغة"
            >
              {locale === "ar" ? "English" : "عربي"}
            </Button>
          </header>

          <div className="px-4 pb-24">
            <TabsContent value="home">
              <HomeTab onConnectAi={() => setTab("me")} />
            </TabsContent>
            <TabsContent value="chats">
              <ChatsTab />
            </TabsContent>
            <TabsContent value="me">
              <MeTab />
            </TabsContent>
          </div>

          <TabsList className="bg-background/95 fixed inset-x-0 bottom-0 grid w-full group-data-[orientation=horizontal]/tabs:h-16 grid-cols-3 rounded-none border-t p-1.5 backdrop-blur">
            {TABS.map(([value, Icon]) => (
              <TabsTrigger
                key={value}
                value={value}
                className="h-full flex-col gap-0.5 text-xs"
              >
                <Icon /> {t(`tab.${value}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}
    </div>
  );
};
