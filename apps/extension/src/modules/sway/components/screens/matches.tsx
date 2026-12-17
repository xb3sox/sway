import { useEffect, useMemo } from "react";

import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import {
  EmptyState,
  Pill,
  Row,
  Section,
  ago,
  useNav,
} from "~/modules/sway/components/panel/kit";
import { openChat } from "~/modules/sway/components/panel/shared";
import { prefetchPhotoNotes } from "~/modules/sway/lib/ai";
import { useSiteConversations, useT } from "~/modules/sway/lib/hooks";
import { matchesOf } from "~/modules/sway/lib/journey";
import { matchRowsOf } from "~/modules/sway/lib/screen-views";

import type { Conversation } from "~/modules/sway/lib/storage";

/** New matches nobody wrote to yet: drafts ready first, one action per row. */
export const Matches = () => {
  const { t } = useT();
  const conversations = useSiteConversations();
  const matches = useMemo(() => matchesOf(conversations), [conversations]);
  useEffect(() => void prefetchPhotoNotes(matches), [matches]);
  const rows = matchRowsOf(matches);
  const ready = rows.filter((c) => c.draft);
  const rest = rows.filter((c) => !c.draft);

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
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground text-xs">
        {t("matches.count", { n: matches.length })}
      </p>
      {ready.length ? (
        <Section title={t("matches.drafts", { n: ready.length })}>
          {ready.map((c) => (
            <MatchRow key={c.matchId} c={c} />
          ))}
        </Section>
      ) : null}
      {rest.length ? (
        <Section title={ready.length ? t("matches.others") : undefined}>
          {rest.map((c) => (
            <MatchRow key={c.matchId} c={c} />
          ))}
        </Section>
      ) : null}
    </div>
  );
};

/** The row is the action: review the draft, or say hi. */
const MatchRow = ({ c }: { c: Conversation }) => {
  const { t, locale } = useT();
  const nav = useNav();
  return (
    <Row
      name={c.name}
      photo={c.photo}
      title={c.name}
      subtitle={
        c.draft?.text ??
        t("matches.matched", { when: ago(c.updatedAt, locale) })
      }
      right={
        c.draft ? (
          <Pill tone="primary">
            <Icons.Sparkles /> {t("matches.review")}
          </Pill>
        ) : (
          <Pill>{t("matches.write")}</Pill>
        )
      }
      onClick={() => nav.open({ screen: "chat", matchId: c.matchId })}
    />
  );
};
