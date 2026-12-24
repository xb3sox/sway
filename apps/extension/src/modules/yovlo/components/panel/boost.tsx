import { useMemo } from "react";

import { intlLocale } from "@workspace/shared/utils";
import { cn } from "@workspace/ui";
import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { boostTime } from "~/modules/yovlo/lib/boost";
import { useConversations, useSettings, useT } from "~/modules/yovlo/lib/hooks";

import { Card } from "./kit";
import { openSwipe } from "./shared";

/**
 * When to Boost: the best hour of the coming week, from when the user's
 * matches write. Boosts are paid: YOVLO only says when, the user taps it.
 */
export const BoostTip = () => {
  const { t } = useT();
  const { locale } = useSettings();
  const conversations = useConversations();
  // Recomputed with the chats; the hour moves on its own when they sync.
  const tip = useMemo(() => boostTime(conversations), [conversations]);
  const when = tip.at.toLocaleString(intlLocale(locale), {
    weekday: "long",
    hour: "numeric",
  });

  return (
    <Card
      className={cn(
        "flex items-center gap-3",
        tip.now && "border-primary/40 bg-primary/5",
      )}
    >
      <Icons.Rocket
        aria-hidden
        className={cn(
          "size-5 shrink-0",
          tip.now ? "text-primary" : "text-muted-foreground",
        )}
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm font-medium">
          {tip.now ? t("boost.now") : t("boost.next", { when })}
        </span>
        <span className="text-muted-foreground text-xs">
          {t(tip.learned ? "boost.learned" : "boost.usual")}
        </span>
      </span>
      {tip.now ? (
        <Button size="sm" variant="secondary" onClick={openSwipe}>
          <Icons.ExternalLink /> {t("common.openTinder")}
        </Button>
      ) : null}
    </Card>
  );
};
