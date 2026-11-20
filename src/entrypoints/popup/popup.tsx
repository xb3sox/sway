import { ChevronRight, Pause, Play, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useAutoSwipe, useConversations, useGoal, useSettings, useT } from "@/lib/hooks";
import { storage } from "@/lib/storage";

/**
 * Clean status glance: goal progress, what needs attention, the master
 * pause, and a shortcut into the full panel.
 */
export const Popup = () => {
  const { t, rtl } = useT();
  const goal = useGoal();
  const conversations = useConversations();
  const autoSwipe = useAutoSwipe();
  const settings = useSettings();
  const [automationPaused, setAutomationPaused] = useState(false);
  const [panelError, setPanelError] = useState(false);

  useEffect(() => {
    void storage.getAutomation().then((a) => setAutomationPaused(a.paused));
  }, []);

  const needsReply = conversations.filter(
    (c) => c.triage?.category === "needs_reply",
  ).length;
  const drafts = conversations.filter((c) => c.draft).length;
  const flagged = conversations.filter((c) => c.flags?.length).length;
  const stale = conversations.filter(
    (c) => c.triage?.category === "stale",
  ).length;

  const togglePause = () => {
    void storage.setAutomation({ paused: !automationPaused }).then(() => {
      void storage.getAutomation().then((a) => setAutomationPaused(a.paused));
    });
  };

  const openPanel = async () => {
    try {
      const current = await chrome.windows.getCurrent();
      await chrome.sidePanel.open({ windowId: current.id as number });
      window.close();
    } catch {
      setPanelError(true);
    }
  };

  const daysLeft = goal
    ? Math.max(
        0,
        Math.ceil((Date.parse(goal.deadline) - Date.now()) / 86_400_000),
      )
    : null;

  return (
    <div dir={rtl ? "rtl" : "ltr"} className="w-[320px] p-3">
      <header className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Sparkles aria-hidden className="text-primary size-4" />
          <span className="text-primary text-sm font-semibold tracking-tight">
            SWAY
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-muted-foreground">
            {automationPaused ? t("popup.resume") : t("popup.pause")}
          </span>
          <Switch checked={!automationPaused} onCheckedChange={togglePause} />
        </div>
      </header>

      <Card className="border-primary/25">
        <CardContent className="flex flex-col gap-2 p-3">
          <p className="text-sm font-medium">
            {goal ? goal.text : t("popup.noGoal")}
          </p>
          {goal ? (
            <p className="text-muted-foreground text-xs">
              {t("popup.goalProgress", {
                target: goal.targetDates,
                days: daysLeft ?? 0,
              })}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <Stat label={t("popup.needsReply")} value={needsReply} highlight={needsReply > 0} />
        <Stat label={t("popup.draftsReady")} value={drafts} highlight={drafts > 0} />
        <Stat label={t("popup.revive")} value={stale} highlight={stale > 0} />
        <Stat label={t("popup.flagged")} value={flagged} highlight={flagged > 0} />
      </div>

      <p className="text-muted-foreground mt-3 text-[10px]">
        {t("popup.swipeNote", {
          swipes: autoSwipe.liked + autoSwipe.passed,
          cap: Math.min(autoSwipe.cap, settings.autoSwipeCap),
        })}
      </p>

      <Button
        className="mt-3 w-full"
        onClick={() => void openPanel()}
        disabled={panelError}
      >
        {panelError ? t("popup.panelError") : t("popup.openPanel")}
        <ChevronRight className="size-3.5" />
      </Button>
    </div>
  );
};

const Stat = ({
  label,
  value,
  highlight,
}: {
  label: string;
  value: number;
  highlight: boolean;
}) => (
  <Card className={highlight ? "border-primary/40" : ""}>
    <CardContent className="flex flex-col items-center gap-0.5 p-2">
      <span className={highlight ? "text-primary text-lg font-semibold" : "text-lg font-semibold"}>
        {value}
      </span>
      <span className="text-muted-foreground text-center text-[10px] leading-tight">
        {label}
      </span>
    </CardContent>
  </Card>
);

// Keep the pause/play icon referenced for the switch label.
void Pause;
void Play;
