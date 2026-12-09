import { useMemo } from "react";

import { Badge } from "@workspace/ui-web/badge";
import { Icons } from "@workspace/ui-web/icons";

import { Coach } from "~/modules/sway/components/panel/coach";
import { Card, EmptyState, Section } from "~/modules/sway/components/panel/kit";
import {
  useActivity,
  useSiteConversations,
  useT,
} from "~/modules/sway/lib/hooks";
import { insightsOf } from "~/modules/sway/lib/journey";
import { learnStyle } from "~/modules/sway/lib/learn";

/** Real numbers only: last 7 days from the activity log + what's working. */
export const Insights = () => {
  const { t } = useT();
  const activity = useActivity();
  const conversations = useSiteConversations();
  const i = useMemo(
    () => insightsOf(activity, conversations),
    [activity, conversations],
  );
  const style = useMemo(() => learnStyle(conversations), [conversations]);
  const peak = Math.max(1, ...i.perDay);

  // Synced chats alone are enough: the coach reads them.
  if (
    !activity.length &&
    !i.openers.sent &&
    !conversations.some((c) => c.messages.length)
  ) {
    return <EmptyState icon={<Icons.BarChart3 />} text={t("insights.empty")} />;
  }

  const tiles = [
    [
      Icons.Heart,
      i.swiped,
      t("insights.swiped"),
      t("insights.liked", { n: i.liked }),
    ],
    [Icons.Send, i.sent, t("insights.sent"), ""],
    [Icons.CalendarCheck, i.dates, t("insights.dates"), ""],
    [
      Icons.Undo2,
      i.replyRate === null ? "–" : `${Math.round(i.replyRate * 100)}%`,
      t("insights.replyRate"),
      i.openers.sent
        ? t("insights.ofOpeners", {
            replied: i.openers.replied,
            sent: i.openers.sent,
          })
        : "",
    ],
  ] as const;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground text-xs">{t("insights.period")}</p>
      <div className="grid grid-cols-2 gap-2">
        {tiles.map(([Icon, n, label, sub]) => (
          <Card key={label} className="flex flex-col gap-0.5">
            <span className="flex items-center gap-1.5 text-xl font-semibold tabular-nums">
              <Icon className="text-primary size-4" /> {n}
            </span>
            <span className="text-muted-foreground text-xs">{label}</span>
            {sub ? (
              <span className="text-muted-foreground text-xs">{sub}</span>
            ) : null}
          </Card>
        ))}
      </div>

      <Coach />

      {i.perDay.some(Boolean) ? (
        <Section title={t("insights.daily")}>
          <Card
            className="flex h-28 items-end gap-2"
            aria-label={t("insights.daily")}
          >
            {i.perDay.map((n, d) => (
              <div
                key={d}
                className="flex h-full flex-1 flex-col items-center justify-end gap-1"
              >
                <div
                  className="bg-primary w-full rounded-sm"
                  style={{
                    height: `${(n / peak) * 100}%`,
                    minHeight: n ? 4 : 1,
                  }}
                  title={String(n)}
                />
              </div>
            ))}
          </Card>
        </Section>
      ) : null}

      {i.openers.winners.length ? (
        <Section title={t("insights.working")}>
          <Card className="flex flex-col gap-2">
            <span className="text-muted-foreground text-xs">
              {t("insights.workingDesc")}
            </span>
            {i.openers.winners.map((w) => (
              <span key={w} className="flex items-start gap-2 text-sm">
                <Icons.Sparkles className="text-primary mt-0.5 size-3.5 shrink-0" />{" "}
                {w}
              </span>
            ))}
          </Card>
        </Section>
      ) : null}

      {style ? (
        <Section title={t("insights.style")}>
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="outline">
              {t("insights.words", { n: style.avgWords })}
            </Badge>
            <Badge variant="outline">
              {style.emojiShare > 0.3
                ? t("insights.emojiOften")
                : style.emojiShare > 0.08
                  ? t("insights.emojiSome")
                  : t("insights.emojiRare")}
            </Badge>
            <Badge variant="outline">
              {/* The Latin-script part is Spanish when most of it is. */}
              {style.arabicShare > 0.6
                ? t("insights.langAr")
                : style.arabicShare > 0.2
                  ? t(
                      style.spanishShare > (1 - style.arabicShare) / 2
                        ? "insights.langMixEs"
                        : "insights.langMix",
                    )
                  : style.spanishShare > 0.5
                    ? t("insights.langEs")
                    : t("insights.langEn")}
            </Badge>
          </div>
        </Section>
      ) : null}
    </div>
  );
};
