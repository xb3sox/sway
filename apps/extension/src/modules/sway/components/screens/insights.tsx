import { useMemo } from "react";

import { cn } from "@workspace/ui";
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
import { dayLabelsOf, insightNumbersOf } from "~/modules/sway/lib/screen-views";

import type {
  InsightKind,
  InsightNumber,
} from "~/modules/sway/lib/screen-views";

const INSIGHT_ICONS: Record<InsightKind, typeof Icons.Heart> = {
  dates: Icons.CalendarCheck,
  replyRate: Icons.Undo2,
  sent: Icons.Send,
  swiped: Icons.Heart,
};

/** Real numbers only: one headline, the rest without zeros, the week as a chart. */
export const Insights = () => {
  const { t } = useT();
  const activity = useActivity();
  const conversations = useSiteConversations();
  const i = useMemo(
    () => insightsOf(activity, conversations),
    [activity, conversations],
  );
  const style = useMemo(() => learnStyle(conversations), [conversations]);

  // Synced chats alone are enough: the coach reads them.
  if (
    !activity.length &&
    !i.openers.sent &&
    !conversations.some((c) => c.messages.length)
  ) {
    return <EmptyState icon={<Icons.BarChart3 />} text={t("insights.empty")} />;
  }

  // Zeros stay out; the most meaningful number leads.
  const [headline, ...more] = insightNumbersOf(i);
  const view = (n: InsightNumber) => ({
    Icon: INSIGHT_ICONS[n.kind],
    value: n.kind === "replyRate" ? `${n.value}%` : String(n.value),
    // Counted labels: "1 Date confirmed", "3 Dates confirmed".
    label: t(`insights.${n.kind}`, { count: n.value }),
    sub:
      n.kind === "swiped"
        ? t("insights.liked", { n: i.liked })
        : n.kind === "replyRate"
          ? t("insights.ofOpeners", {
              replied: i.openers.replied,
              sent: i.openers.sent,
            })
          : "",
  });

  return (
    <div className="flex flex-col gap-4">
      {headline ? (
        <Headline {...view(headline)} period={t("insights.period")} />
      ) : (
        <p className="text-muted-foreground text-xs">{t("insights.period")}</p>
      )}

      {more.length ? (
        <Section title={t("insights.more")}>
          <div className="grid grid-cols-2 gap-2">
            {more.map(view).map(({ Icon, value, label, sub }, k) => (
              <Card
                key={label}
                className={cn(
                  "flex flex-col gap-0.5",
                  // An odd last tile takes the whole row: no empty cell.
                  more.length % 2 && k === more.length - 1 && "col-span-2",
                )}
              >
                <span className="flex items-center gap-1.5 text-lg font-semibold tabular-nums">
                  <Icon className="text-primary size-4" /> {value}
                </span>
                <span className="text-muted-foreground text-xs">{label}</span>
                {sub ? (
                  <span className="text-muted-foreground text-xs">{sub}</span>
                ) : null}
              </Card>
            ))}
          </div>
        </Section>
      ) : null}

      {i.perDay.some(Boolean) ? (
        <Section title={t("insights.daily")}>
          <DailyChart perDay={i.perDay} />
        </Section>
      ) : null}

      <Coach />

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

/** The week's one number that matters most. */
const Headline = ({
  Icon,
  value,
  label,
  sub,
  period,
}: {
  Icon: typeof Icons.Heart;
  value: string;
  label: string;
  sub: string;
  period: string;
}) => (
  <Card className="border-primary/30 bg-primary/5 flex items-center gap-3">
    <span className="bg-peach text-primary flex size-12 shrink-0 items-center justify-center rounded-xl">
      <Icon aria-hidden className="size-6" />
    </span>
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="text-primary text-xs font-semibold">{period}</span>
      <span className="text-3xl font-semibold tracking-tight tabular-nums">
        {value}
      </span>
      <span className="text-sm font-medium">{label}</span>
      {sub ? (
        <span className="text-muted-foreground text-xs">{sub}</span>
      ) : null}
    </span>
  </Card>
);

/** Seven bars with day names; the image reads as a sentence for screen readers. */
const DailyChart = ({ perDay }: { perDay: number[] }) => {
  const { t, locale } = useT();
  const days = dayLabelsOf(locale);
  const names = dayLabelsOf(locale, undefined, "long");
  const peak = Math.max(1, ...perDay);
  const list = perDay.map((n, d) => `${names[d]} ${n}`).join(", ");

  return (
    <Card role="img" aria-label={t("insights.chartAlt", { list })}>
      <div aria-hidden className="flex h-28 items-end gap-2">
        {perDay.map((n, d) => (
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
              className={
                n ? "bg-primary w-full rounded-sm" : "bg-border w-full"
              }
              style={{
                height: n ? `${(n / peak) * 75}%` : 1,
                minHeight: n ? 4 : 1,
              }}
            />
          </div>
        ))}
      </div>
      <div aria-hidden className="mt-1.5 flex gap-2">
        {days.map((day, d) => (
          <span
            key={d}
            className="text-muted-foreground min-w-0 flex-1 truncate text-center text-xs"
          >
            {day}
          </span>
        ))}
      </div>
    </Card>
  );
};
