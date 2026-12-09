import { useEffect, useMemo } from "react";

import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import {
  EmptyState,
  Pill,
  Row,
  ago,
  useNav,
} from "~/modules/sway/components/panel/kit";
import { openChat } from "~/modules/sway/components/panel/shared";
import { prefetchPhotoNotes } from "~/modules/sway/lib/ai";
import { useSiteConversations, useT } from "~/modules/sway/lib/hooks";
import { matchesOf } from "~/modules/sway/lib/journey";

/** New matches nobody wrote to yet — each one is a chance to open. */
export const Matches = () => {
  const { t, locale } = useT();
  const nav = useNav();
  const conversations = useSiteConversations();
  const matches = useMemo(() => matchesOf(conversations), [conversations]);
  useEffect(() => void prefetchPhotoNotes(matches), [matches]);

  if (!matches.length) {
    return (
      <EmptyState
        icon={<Icons.Heart />}
        text={t("matches.empty")}
        action={
          <Button size="sm" onClick={() => openChat()}>
            <Icons.ExternalLink /> {t("common.openTinder")}
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-muted-foreground text-xs">
        {t("matches.count", { n: matches.length })}
      </p>
      {matches.map((c) => (
        <Row
          key={c.matchId}
          name={c.name}
          photo={c.photo}
          title={c.name}
          subtitle={
            c.draft?.text ??
            t("matches.sayHi", { when: ago(c.updatedAt, locale) })
          }
          right={
            c.draft ? (
              <Pill tone="primary">
                <Icons.Sparkles /> {t("chat.ready")}
              </Pill>
            ) : null
          }
          onClick={() => nav.open({ screen: "chat", matchId: c.matchId })}
        />
      ))}
    </div>
  );
};
