import { cn } from "@workspace/ui";
import { Icons } from "@workspace/ui-web/icons";

import {
  useConversations,
  useProfile,
  useSettings,
  useT,
  useTaste,
} from "~/modules/yovlo/lib/hooks";
import { ALL_HUBS, suggestHubs } from "~/modules/yovlo/lib/hubs";
import { storage } from "~/modules/yovlo/lib/storage";
import {
  leanings,
  traitKind,
  traitValue,
  withChats,
} from "~/modules/yovlo/lib/taste";

import { Card, HIT } from "./kit";
import { openHub } from "./shared";

/** Explore hubs that fit the user's goal and type: one tap opens one in Tinder. */
export const HubSuggestions = () => {
  const { t } = useT();
  const { exploreHubs } = useSettings();
  const suggested = useSuggestedHubs();
  // The user's own picks first: those are where auto-swipe goes too.
  const hubs = exploreHubs.length ? exploreHubs : suggested;

  return (
    <Card className="flex flex-col gap-3">
      <span className="flex flex-col gap-0.5">
        <span className="flex items-center gap-2 text-sm font-medium">
          <Icons.Search className="text-primary size-4" aria-hidden />
          {t("hubs.title")}
        </span>
        <span className="text-muted-foreground text-xs">{t("hubs.sub")}</span>
      </span>
      <div className="flex flex-wrap gap-2">
        {hubs.map((hub) => (
          <button
            key={hub}
            type="button"
            onClick={() => openHub(hub)}
            className={cn(
              HIT,
              "bg-card hover:border-primary flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors",
            )}
          >
            <Icons.Sparkles className="text-primary size-3.5" aria-hidden />
            {hub}
          </button>
        ))}
      </div>
    </Card>
  );
};

/** Hubs that fit the user's goal, interests and the traits they like. */
const useSuggestedHubs = () => {
  const { intent, prefs, goalNote } = useSettings();
  const profile = useProfile();
  const taste = useTaste();
  const conversations = useConversations();
  const liked = leanings(withChats(taste, conversations))
    .filter(([trait, v]) => v > 0.4 && traitKind(trait) === "interest")
    .map(([trait]) => traitValue(trait));
  return suggestHubs(
    intent,
    prefs,
    [...(profile?.interests ?? []), ...liked, goalNote].filter(Boolean),
  );
};

/** Settings: the Explore categories auto-swipe visits after the main stack. */
export const ExploreHubsPicker = () => {
  const { t } = useT();
  const { exploreHubs } = useSettings();
  const suggested = useSuggestedHubs();
  const list = [...new Set([...suggested, ...ALL_HUBS])];
  const toggle = (hub: string) =>
    void storage.setSettings({
      exploreHubs: exploreHubs.includes(hub)
        ? exploreHubs.filter((h) => h !== hub)
        : [...exploreHubs, hub],
    });

  return (
    <div
      className="flex flex-wrap gap-x-2 gap-y-3.5"
      role="group"
      aria-label={t("hubs.pick")}
    >
      {list.map((hub) => {
        const on = exploreHubs.includes(hub);
        return (
          <button
            key={hub}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(hub)}
            className={cn(
              HIT,
              "flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors",
              on
                ? "border-primary bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground hover:border-primary/60",
            )}
          >
            {on ? (
              <Icons.Check className="size-3.5" aria-hidden />
            ) : suggested.includes(hub) ? (
              <Icons.Sparkles className="text-primary size-3.5" aria-hidden />
            ) : null}
            {hub}
          </button>
        );
      })}
    </div>
  );
};
