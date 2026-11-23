import { Icons } from "@workspace/ui-web/icons";

import {
  useConversations,
  useProfile,
  useSettings,
  useT,
  useTaste,
} from "~/modules/sway/lib/hooks";
import { suggestHubs } from "~/modules/sway/lib/hubs";
import {
  leanings,
  traitKind,
  traitValue,
  withChats,
} from "~/modules/sway/lib/taste";

import { Section } from "./kit";
import { openHub } from "./shared";

/** Explore hubs that fit the user's goal and type: one tap opens one in Tinder. */
export const HubSuggestions = () => {
  const { t } = useT();
  const { intent, prefs, goalNote } = useSettings();
  const profile = useProfile();
  const taste = useTaste();
  const conversations = useConversations();

  const liked = leanings(withChats(taste, conversations))
    .filter(([trait, v]) => v > 0.4 && traitKind(trait) === "interest")
    .map(([trait]) => traitValue(trait));
  const hubs = suggestHubs(
    intent,
    prefs,
    [...(profile?.interests ?? []), ...liked, goalNote].filter(Boolean),
  );

  return (
    <Section title={t("hubs.title")}>
      <span className="text-muted-foreground text-xs">{t("hubs.sub")}</span>
      <div className="flex flex-wrap gap-1.5">
        {hubs.map((hub) => (
          <button
            key={hub}
            type="button"
            onClick={() => openHub(hub)}
            className="bg-card hover:border-primary flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors"
          >
            <Icons.Sparkles className="text-primary size-3.5" aria-hidden />
            {hub}
          </button>
        ))}
      </div>
    </Section>
  );
};
