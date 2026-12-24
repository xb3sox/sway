import { useEffect, useMemo } from "react";

import { cn } from "@workspace/ui";
import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { BoostTip } from "~/modules/yovlo/components/panel/boost";
import { FirstImpression } from "~/modules/yovlo/components/panel/first-impression";
import { HubSuggestions } from "~/modules/yovlo/components/panel/hubs";
import {
  Avatar,
  Card,
  EmptyState,
  HIT,
  ROWS,
  Row,
  Section,
  ago,
  useNav,
} from "~/modules/yovlo/components/panel/kit";
import { openChat } from "~/modules/yovlo/components/panel/shared";
import { prefetchPhotoNotes } from "~/modules/yovlo/lib/ai";
import { useSiteConversations, useT } from "~/modules/yovlo/lib/hooks";
import { matchesOf } from "~/modules/yovlo/lib/journey";
import { groupMatches } from "~/modules/yovlo/lib/matches-view";

/** New matches nobody wrote to yet — each one is a chance to open. */
export const Matches = () => {
  const { t, locale } = useT();
  const nav = useNav();
  const conversations = useSiteConversations();
  const matches = useMemo(() => matchesOf(conversations), [conversations]);
  useEffect(() => void prefetchPhotoNotes(matches), [matches]);

  if (!matches.length) {
    return (
      <div className="flex flex-col gap-6">
        <EmptyState
          icon={<Icons.Heart />}
          text={t("matches.empty")}
          action={
            <Button size="sm" className={HIT} onClick={() => openChat()}>
              <Icons.ExternalLink /> {t("common.openTinder")}
            </Button>
          }
        />
        <FindPeople />
      </div>
    );
  }

  const { ready, sayHi } = groupMatches(matches);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground text-xs">
        {t("matches.count", { n: matches.length })}
      </p>
      {ready.length ? (
        <Section title={t("matches.readyTitle", { n: ready.length })}>
          {ready.map((c) => (
            <Card key={c.matchId} className="flex flex-col gap-2">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar name={c.name} photo={c.photo} />
                <div className="min-w-0 flex-1">
                  <p dir="auto" className="truncate text-sm font-medium">
                    {c.name}
                  </p>
                  <p className="text-muted-foreground truncate text-xs">
                    {t("matches.matchedAt", { when: ago(c.updatedAt, locale) })}
                  </p>
                </div>
              </div>
              <div className="bg-draft text-draft-foreground rounded-2xl rounded-ee-md px-3 py-2">
                <p
                  dir="auto"
                  className="line-clamp-3 text-sm break-words whitespace-pre-line"
                >
                  {c.draft?.text}
                </p>
              </div>
              <Button
                size="sm"
                className={cn(HIT, "w-full")}
                aria-label={t("matches.reviewFor", { name: c.name })}
                onClick={() => nav.open({ screen: "chat", matchId: c.matchId })}
              >
                {t("matches.review")}
              </Button>
            </Card>
          ))}
        </Section>
      ) : null}
      {sayHi.length ? (
        <Section title={t("matches.sayHiTitle", { n: sayHi.length })}>
          <ul className={ROWS}>
            {sayHi.map((c) => (
              <li key={c.matchId}>
                <Row
                  name={c.name}
                  photo={c.photo}
                  title={c.name}
                  subtitle={t("matches.sayHi", {
                    when: ago(c.updatedAt, locale),
                  })}
                  onClick={() =>
                    nav.open({ screen: "chat", matchId: c.matchId })
                  }
                />
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
      <FindPeople />
    </div>
  );
};

/** Tools for meeting someone new, next to the matches they lead to. */
const FindPeople = () => {
  const { t } = useT();
  return (
    <Section title={t("matches.find")}>
      <FirstImpression />
      <BoostTip />
      <HubSuggestions />
    </Section>
  );
};
