import { Inbox, Target, User, Zap } from "lucide-react";
import { useState } from "react";

import { AutopilotTab } from "@/components/panel/autopilot-tab";
import { InboxTab } from "@/components/panel/inbox-tab";
import { MeTab } from "@/components/panel/me-tab";
import { Onboarding } from "@/components/panel/onboarding";
import { daysLeft } from "@/components/panel/shared";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAutomation, useGoal, useSettings, useT } from "@/lib/hooks";
import { storage } from "@/lib/storage";

export const App = () => {
  const { t, locale, rtl } = useT();
  const settings = useSettings();
  const automation = useAutomation();
  const goal = useGoal();
  const [tab, setTab] = useState("inbox");

  return (
    <div
      dir={rtl ? "rtl" : "ltr"}
      lang={locale}
      className="bg-background text-foreground min-h-screen"
    >
      {!settings.onboarded ? (
        <Onboarding />
      ) : (
        <>
          <header className="flex items-center gap-2 px-4 pt-4">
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
              aria-label="Language"
            >
              {locale === "ar" ? "EN" : "ع"}
            </Button>
            <Switch
              checked={!automation.paused}
              onCheckedChange={(on) =>
                void storage.setAutomation({ paused: !on })
              }
              aria-label={automation.paused ? t("app.paused") : t("app.active")}
              title={automation.paused ? t("app.paused") : t("app.active")}
            />
          </header>

          <Tabs
            value={tab}
            onValueChange={setTab}
            className="gap-3 px-4 pt-3 pb-6"
          >
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="inbox">
                <Inbox /> {t("tab.inbox")}
              </TabsTrigger>
              <TabsTrigger value="autopilot">
                <Zap /> {t("tab.autopilot")}
              </TabsTrigger>
              <TabsTrigger value="me">
                <User /> {t("tab.me")}
              </TabsTrigger>
            </TabsList>
            <TabsContent value="inbox">
              <InboxTab onConnectAi={() => setTab("me")} />
            </TabsContent>
            <TabsContent value="autopilot">
              <AutopilotTab />
            </TabsContent>
            <TabsContent value="me">
              <MeTab />
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
};
