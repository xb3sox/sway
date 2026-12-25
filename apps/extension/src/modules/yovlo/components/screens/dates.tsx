import { useEffect, useMemo, useState } from "react";

import { intlLocale } from "@workspace/shared/utils";
import { cn } from "@workspace/ui";
import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import {
  Avatar,
  Card,
  DatePill,
  EmptyState,
  HIT,
  Section,
  Segmented,
  useNav,
} from "~/modules/yovlo/components/panel/kit";
import { datesView } from "~/modules/yovlo/lib/dates-view";
import { useSiteConversations, useT } from "~/modules/yovlo/lib/hooks";
import { datesOf, whenOf } from "~/modules/yovlo/lib/journey";
import { confirmDate } from "~/modules/yovlo/lib/telemetry";

import type { Conversation } from "~/modules/yovlo/lib/storage";

/** Dates: what needs a step, the next one up close, past ones in a list. */
export const Dates = () => {
  const { t, locale } = useT();
  const nav = useNav();
  const conversations = useSiteConversations();
  // A minute clock: "tomorrow" turns into "today" and a date that has started
  // stops being the next one, even when nothing in storage changes.
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  const { groups, upcoming, past } = useMemo(
    () => ({
      groups: datesView(conversations, now),
      ...datesOf(conversations, now),
    }),
    [conversations, now],
  );

  const [view, setView] = useState<"upcoming" | "past">("upcoming");
  const fmt = new Intl.DateTimeFormat(intlLocale(locale), {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
  const rtf = new Intl.RelativeTimeFormat(intlLocale(locale), {
    numeric: "auto",
  });
  const open = (c: Conversation) =>
    nav.open({ screen: "chat", matchId: c.matchId });
  const { featured, needsStep, confirmed, undated } = groups;
  const featuredAt = featured ? whenOf(featured.date?.when) : null;
  const edit = (c: Conversation) => (
    <Button
      size="sm"
      variant="outline"
      // Solid in dark: it can sit on the peach card.
      className="text-foreground dark:bg-background dark:hover:bg-muted min-h-11 flex-1"
      onClick={() => nav.open({ screen: "plan", matchId: c.matchId })}
    >
      {t("plan.edit")}
    </Button>
  );
  const stepCard = (c: Conversation) => (
    <DateCard
      key={c.matchId}
      c={c}
      fmt={fmt}
      actions={
        <>
          {whenOf(c.date?.when) !== null ? edit(c) : null}
          {whenOf(c.date?.when) === null ? (
            <Button
              size="sm"
              className={cn(HIT, "flex-1")}
              onClick={() => nav.open({ screen: "plan", matchId: c.matchId })}
            >
              <Icons.CalendarHeart /> {t("dates.setDay")}
            </Button>
          ) : (
            <Button
              size="sm"
              className={cn(HIT, "flex-1")}
              onClick={() => void confirmDate(c.matchId)}
            >
              <Icons.CalendarCheck /> {t("chat.confirm")}
            </Button>
          )}
          <Button
            size="sm"
            variant="secondary"
            className={cn(HIT, "flex-1")}
            onClick={() => open(c)}
          >
            {t("dates.openChat")}
          </Button>
        </>
      }
    />
  );

  return (
    <div className="flex flex-col gap-3">
      <Segmented
        label={t("tab.dates")}
        value={view}
        onChange={setView}
        options={[
          ["upcoming", `${t("dates.upcoming")} ${upcoming.length || ""}`],
          ["past", t("dates.past")],
        ]}
      />
      {view === "past" ? (
        past.length ? (
          past.map((c) => (
            <DateCard
              key={c.matchId}
              c={c}
              fmt={fmt}
              actions={
                <Button
                  size="sm"
                  variant="secondary"
                  className={cn(HIT, "flex-1")}
                  onClick={() => open(c)}
                >
                  {t("dates.openChat")}
                </Button>
              }
            />
          ))
        ) : (
          <EmptyState
            icon={<Icons.CalendarHeart />}
            text={t("dates.emptyPast")}
          />
        )
      ) : upcoming.length ? (
        <>
          {featured && featuredAt !== null ? (
            <Card
              key={featured.matchId}
              className="border-input flex flex-col gap-3"
            >
              <span className="flex items-center gap-3">
                <Avatar
                  name={featured.name}
                  photo={featured.photo}
                  className="size-12"
                />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-xs font-semibold">
                    {t("dates.next")} · {rtf.format(groups.featuredDays, "day")}
                  </span>
                  <span className="text-sm font-medium break-words">
                    {t("dates.with", { name: featured.name })}
                  </span>
                </span>
              </span>
              <span className="flex items-center gap-1.5 text-xs font-semibold">
                <Icons.Check aria-hidden className="size-3.5 shrink-0" />
                {t("date.confirmed")}
              </span>
              <span className="bg-success text-success-foreground flex min-w-0 flex-col gap-0.5 rounded-xl px-4 py-3">
                <span className="text-base font-semibold">
                  {fmt.format(featuredAt)}
                </span>
                {featured.date?.place ? (
                  <span className="flex min-w-0 items-center gap-1 text-sm">
                    <Icons.MapPin className="size-3.5 shrink-0" />
                    <span className="min-w-0 break-words">
                      {featured.date.place}
                    </span>
                  </span>
                ) : null}
              </span>
              <div className="flex flex-wrap gap-2">
                {edit(featured)}
                <Button className="h-11 flex-1" onClick={() => open(featured)}>
                  <Icons.MessageCircle /> {t("dates.openChat")}
                </Button>
              </div>
            </Card>
          ) : null}
          {needsStep.length ? (
            <Section title={t("dates.needsStep")}>
              {needsStep.map(stepCard)}
            </Section>
          ) : null}
          {confirmed.length ? (
            <Section title={t("dates.alsoConfirmed")}>
              {confirmed.map((c) => (
                <DateCard
                  key={c.matchId}
                  c={c}
                  fmt={fmt}
                  actions={
                    <>
                      {" "}
                      {edit(c)}
                      <Button
                        size="sm"
                        variant="secondary"
                        className={cn(HIT, "flex-1")}
                        onClick={() => open(c)}
                      >
                        {t("dates.openChat")}
                      </Button>
                    </>
                  }
                />
              ))}
            </Section>
          ) : null}
          {undated.length ? (
            <Section title={t("dates.pickDay")}>
              {undated.map(stepCard)}
            </Section>
          ) : null}
        </>
      ) : (
        <EmptyState
          icon={<Icons.CalendarHeart />}
          text={t("dates.empty")}
          action={
            <Button
              size="sm"
              variant="secondary"
              className={HIT}
              onClick={() => nav.go("chats")}
            >
              {t("dates.goChats")}
            </Button>
          }
        />
      )}
    </div>
  );
};

/** One compact date: who, when, where, state, then the given actions. */
const DateCard = ({
  c,
  fmt,
  actions,
}: {
  c: Conversation;
  fmt: Intl.DateTimeFormat;
  actions: React.ReactNode;
}) => {
  const { t } = useT();
  const d = c.date;
  if (!d) return null;
  // Unreadable text ("Sat 7 pm") is a normal state, never a crash.
  const at = whenOf(d.when);

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Avatar name={c.name} photo={c.photo} />
        <span className="flex min-w-0 flex-1 flex-col">
          {/* Wrap, never cut: the name is the point of the row. */}
          <span className="text-sm font-medium break-words">
            {t("dates.with", { name: c.name })}
          </span>
          <span className="text-muted-foreground flex items-center gap-1 text-xs">
            <Icons.Clock className="size-3 shrink-0" />
            <span className="min-w-0">
              {at === null ? t("dates.noDay") : fmt.format(at)}
            </span>
          </span>
          {d.place ? (
            <span className="text-muted-foreground flex items-center gap-1 text-xs">
              <Icons.MapPin className="size-3 shrink-0" />
              <span className="min-w-0 truncate">{d.place}</span>
            </span>
          ) : null}
        </span>
        <DatePill date={d} />
      </div>
      <div className="flex flex-wrap gap-2">{actions}</div>
    </Card>
  );
};
