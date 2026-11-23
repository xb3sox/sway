import { cn } from "@workspace/ui";
import { Label } from "@workspace/ui-web/label";
import { ToggleGroup, ToggleGroupItem } from "@workspace/ui-web/toggle-group";

import { useGoal, useProfile, useT } from "~/modules/sway/lib/hooks";
import { storage } from "~/modules/sway/lib/storage";

const DAY = 86_400_000;

/** Selected toggle = filled pill (Base UI marks it `data-pressed`). */
const PILL =
  "data-pressed:bg-primary data-pressed:text-primary-foreground data-pressed:border-primary h-8 rounded-full px-3 text-xs";

const SPANS = [
  [14, "goal.weeks2"],
  [30, "goal.month"],
  [90, "goal.months3"],
] as const;

export const daysLeft = (deadline: string) =>
  Math.max(0, Math.ceil((Date.parse(deadline) - Date.now()) / DAY));

/** Goal in two taps: how many dates, by when. Text comes from the imported profile. */
export const GoalPicker = () => {
  const { t } = useT();
  const goal = useGoal();
  const profile = useProfile();
  const target = goal?.targetDates ?? 0;
  const span = goal
    ? Math.round((Date.parse(goal.deadline) - goal.createdAt) / DAY)
    : 0;

  const save = (targetDates: number, days: number) => {
    const createdAt = Date.now();
    void storage.setGoal({
      text: profile?.lookingFor || t("goal.default"),
      targetDates,
      datesDone: goal?.datesDone ?? 0,
      deadline: new Date(createdAt + days * DAY).toISOString(),
      createdAt,
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label className="text-muted-foreground text-xs">
          {t("onb.goal.dates")}
        </Label>
        <ToggleGroup
          variant="outline"
          value={target ? [String(target)] : []}
          onValueChange={([v]) => v && save(Number(v), span || 30)}
        >
          {[1, 2, 3, 5].map((n) => (
            <ToggleGroupItem
              key={n}
              value={String(n)}
              className={cn(PILL, "w-11")}
            >
              {n}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label className="text-muted-foreground text-xs">
          {t("onb.goal.by")}
        </Label>
        <ToggleGroup
          variant="outline"
          value={
            span
              ? [
                  String(
                    SPANS.reduce(
                      (a, [d]) =>
                        Math.abs(d - span) < Math.abs(a - span) ? d : a,
                      30,
                    ),
                  ),
                ]
              : []
          }
          onValueChange={([v]) => v && save(target || 2, Number(v))}
        >
          {SPANS.map(([days, key]) => (
            <ToggleGroupItem key={days} value={String(days)} className={PILL}>
              {t(key)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
    </div>
  );
};

/**
 * Shows a tinder page in the user's existing tinder tab (focusing it), or
 * opens one. The panel controls; the actions happen in tinder.
 */
const openTinder = async (path: string) => {
  const url = `https://tinder.com${path}`;
  // Tinder allows one active tab: reuse the one used last (a full load reclaims it).
  const [tab] = (
    await chrome.tabs.query({
      url: ["https://tinder.com/*", "https://*.tinder.com/*"],
    })
  ).sort((a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0));

  if (tab?.id === undefined) {
    await chrome.tabs.create({ url });
    return;
  }

  await chrome.tabs.update(tab.id, { url, active: true });
  await chrome.windows.update(tab.windowId, { focused: true });
};

export const openChat = (matchId?: string) => {
  if (matchId) void storage.setOpening({ matchId, at: Date.now() });
  void openTinder(matchId ? `/app/messages/${matchId}` : "/app/messages");
};

/** Opens the user's own tinder profile; the content script imports it. */
export const openTinderProfile = () => void openTinder("/app/profile");
