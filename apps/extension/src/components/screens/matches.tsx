import { ExternalLink, Heart, Sparkles } from "lucide-react";
import { useEffect, useMemo } from "react";

import { EmptyState, Pill, Row, ago, useNav } from "@/components/panel/kit";
import { openChat } from "@/components/panel/shared";
import { Button } from "@/components/ui/button";
import { prefetchPhotoNotes } from "@/lib/ai";
import { useConversations, useT } from "@/lib/hooks";
import { matchesOf } from "@/lib/journey";

/** New matches nobody wrote to yet — each one is a chance to open. */
export const Matches = () => {
  const { t } = useT();
  const nav = useNav();
  const conversations = useConversations();
  const matches = useMemo(() => matchesOf(conversations), [conversations]);
  useEffect(() => void prefetchPhotoNotes(matches), [matches]);

  if (!matches.length) {
    return (
      <EmptyState
        icon={<Heart />}
        text={t("matches.empty")}
        action={
          <Button size="sm" onClick={() => openChat()}>
            <ExternalLink /> {t("common.openTinder")}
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
            c.draft?.text ?? t("matches.sayHi", { when: ago(c.updatedAt) })
          }
          right={
            c.draft ? (
              <Pill tone="primary">
                <Sparkles /> {t("chat.ready")}
              </Pill>
            ) : null
          }
          onClick={() => nav.open({ screen: "chat", matchId: c.matchId })}
        />
      ))}
    </div>
  );
};
