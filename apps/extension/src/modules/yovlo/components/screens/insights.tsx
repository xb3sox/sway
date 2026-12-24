import { useMemo } from "react";

import { cn } from "@workspace/ui";
import { Badge } from "@workspace/ui-web/badge";
import { Icons } from "@workspace/ui-web/icons";

import { Coach } from "~/modules/yovlo/components/panel/coach";
import {
  Card,
  EmptyState,
  Section,
} from "~/modules/yovlo/components/panel/kit";
import {
  useActivity,
  useSiteConversations,
  useT,
} from "~/modules/yovlo/lib/hooks";
import { weekView } from "~/modules/yovlo/lib/insights-view";
import { insightsOf } from "~/modules/yovlo/lib/journey";
import { learnStyle } from "~/modules/yovlo/lib/learn";

/** Real numbers only: last 7 days from the activity log + what's working. */
export const Insights = () => {
  const { t, locale } = useT();
  const activity = useActivity();
  const conversations = useSiteConversations();
  // The clock is read inside each memo, again whenever the data changes.
  const i = useMemo(
    () => insightsOf(activity, conversations),
    [activity, conversations],
  );
  const week = useMemo(() => weekView(activity, locale), [activity, locale]);
  const style = useMemo(() => learnStyle(conversations), [conversations]);

  // Synced chats alone are enough: the coach reads them.
  if (
    !activity.length &&
    !i.openers.sent &&
    !conversations.some((c) => c.messages.length)
  ) {
    return <EmptyState icon={<Icons.BarChart3 />} text={t("insights.empty")} />;
  }

  const stats = [
    [i.swiped, t("insights.swiped"), t("insights.liked", { count: i.liked })],
    [i.sent, t("insights.sent"), ""],
    [i.dates, t("insights.dates"), ""],
  ] as const;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground text-xs">{t("insights.period")}</p>

      <Card className="flex flex-col gap-0.5">
        {i.replyRate === null ? (
          <span className="text-muted-foreground text-sm">
            {t("insights.noRate")}
          </span>
        ) : (
          <span className="text-3xl font-semibold tabular-nums">
            {Math.round(i.replyRate * 100)}%
          </span>
        )}
        <span className="text-sm font-medium">{t("insights.replyRate")}</span>
        {i.openers.sent ? (
          <span className="text-muted-foreground text-xs">
            {t("insights.ofOpeners", {
              replied: i.openers.replied,
              sent: i.openers.sent,
            })}
          </span>
        ) : null}
      </Card>

      <div className="grid grid-cols-3 gap-2">
        {stats.map(([n, label, sub]) => (
          <Card key={label} className="flex flex-col gap-0.5 p-2.5">
            <span
              className={cn(
                "text-xl font-semibold tabular-nums",
                n === 0 && "text-muted-foreground",
              )}
            >
              {n}
            </span>
            <span className="text-muted-foreground text-xs leading-tight">
              {label}
            </span>
            {sub ? (
              <span className="text-muted-foreground text-xs leading-tight">
                {sub}
              </span>
            ) : null}
          </Card>
        ))}
      </div>

      <Coach />

      {week.counts.some(Boolean) ? (
        <Section title={t("insights.daily")}>
          <Card
            role="img"
            aria-label={t("insights.dailyAria", { list: week.list })}
            className="flex flex-col gap-1"
          >
            <div aria-hidden="true" className="flex h-28 items-end gap-2">
              {week.counts.map((n, d) => (
                <div
                  key={d}
                  className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
                >
                  {n ? (
                    <span className="text-muted-foreground text-xs tabular-nums">
                      {n}
                    </span>
                  ) : null}
                  <div
                    className="bg-primary w-full rounded-sm"
                    style={{
                      height: `${(n / week.peak) * 80}%`,
                      minHeight: n ? 4 : 1,
                    }}
                  />
                </div>
              ))}
            </div>
            <div
              aria-hidden="true"
              className="text-muted-foreground flex gap-2 text-xs"
            >
              {week.labels.map((d, k) => (
                <span key={k} className="min-w-0 flex-1 text-center">
                  {d.narrow}
                </span>
              ))}
            </div>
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
              {t("insights.words", { count: style.avgWords })}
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
