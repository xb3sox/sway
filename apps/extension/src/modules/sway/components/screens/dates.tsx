import { useMemo, useState } from "react";

import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import {
  Avatar,
  Card,
  EmptyState,
  Pill,
  Section,
  Segmented,
  useNav,
} from "~/modules/sway/components/panel/kit";
import { useSiteConversations, useT } from "~/modules/sway/lib/hooks";
import { datesOf, whenOf } from "~/modules/sway/lib/journey";
import {
  dateActionOf,
  howSoon,
  nextDateOf,
} from "~/modules/sway/lib/screen-views";
import { confirmDate } from "~/modules/sway/lib/telemetry";

import type { Conversation } from "~/modules/sway/lib/storage";

/** Dates: the next one leads with how soon it is; the rest offer one action each. */
export const Dates = () => {
  const { t } = useT();
  const nav = useNav();
  const conversations = useSiteConversations();
  const { upcoming, past } = useMemo(
    () => datesOf(conversations),
    [conversations],
  );
  const [view, setView] = useState<"upcoming" | "past">("upcoming");
  const next = view === "upcoming" ? nextDateOf(upcoming) : null;
  const rest = (view === "upcoming" ? upcoming : past).filter(
    (c) => c !== next,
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
      {next ? <NextDate c={next} /> : null}
      {rest.length ? (
        <Section title={next ? t("dates.later") : undefined}>
          {rest.map((c) => (
            <DateCard key={c.matchId} c={c} isPast={view === "past"} />
          ))}
        </Section>
      ) : next ? null : (
        <EmptyState
          icon={<Icons.CalendarHeart />}
          text={view === "upcoming" ? t("dates.empty") : t("dates.emptyPast")}
          action={
            view === "upcoming" ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => nav.go("chats")}
              >
                {t("dates.goChats")}
              </Button>
            ) : undefined
          }
        />
      )}
    </div>
  );
};

/** The soonest date with a day: how soon, when, where, and its one action. */
const NextDate = ({ c }: { c: Conversation }) => {
  const { t, locale } = useT();
  const d = c.date!;
  const at = whenOf(d.when)!;

  return (
    <Card className="border-primary/30 bg-primary/5 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-primary text-xs font-semibold">
          {t("dates.next")}
        </span>
        <StagePill stage={d.stage} />
      </div>
      <div className="flex items-center gap-3">
        <Avatar name={c.name} photo={c.photo} className="size-12" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-2xl font-semibold tracking-tight first-letter:uppercase">
            {howSoon(at, locale)}
          </span>
          <span className="truncate text-sm font-medium">
            {t("dates.with", { name: c.name })}
          </span>
        </span>
      </div>
      <When at={at} place={d.place} />
      <DateAction c={c} />
    </Card>
  );
};

/** Any other date: who, when, where, one action. */
const DateCard = ({ c, isPast }: { c: Conversation; isPast: boolean }) => {
  const { t } = useT();
  const d = c.date!;

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <Avatar name={c.name} photo={c.photo} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex items-center justify-between gap-2">
            <span className="truncate text-sm font-medium">
              {t("dates.with", { name: c.name })}
            </span>
            <StagePill stage={d.stage} />
          </span>
          <When at={whenOf(d.when)} place={d.place} />
        </span>
      </div>
      {isPast ? <OpenChatButton c={c} /> : <DateAction c={c} />}
    </Card>
  );
};

const StagePill = ({ stage }: { stage: "proposed" | "confirmed" }) => {
  const { t } = useT();
  const confirmed = stage === "confirmed";
  return (
    <Pill tone={confirmed ? "success" : "muted"}>
      {confirmed ? <Icons.CalendarCheck /> : <Icons.Clock />}{" "}
      {t(`date.${stage}`)}
    </Pill>
  );
};

/** Day and place lines. Unreadable text ("Sat 7 pm") is a normal state, never a crash. */
const When = ({ at, place }: { at: number | null; place?: string }) => {
  const { t, locale } = useT();
  const fmt = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
  return (
    <span className="text-muted-foreground flex min-w-0 flex-col gap-0.5 text-xs">
      <span className="flex min-w-0 items-center gap-1">
        <Icons.Clock className="size-3 shrink-0" />
        {/* One line: a time never breaks as "8:00 / PM". */}
        <span className="truncate whitespace-nowrap">
          {at === null ? t("dates.noDay") : fmt.format(at)}
        </span>
      </span>
      {place ? (
        <span className="flex min-w-0 items-center gap-1">
          <Icons.MapPin className="size-3 shrink-0" />
          <span className="truncate">{place}</span>
        </span>
      ) : null}
    </span>
  );
};

/** The single next step for an upcoming date: set a day, confirm it, or open the chat. */
const DateAction = ({ c }: { c: Conversation }) => {
  const { t } = useT();
  const nav = useNav();
  const action = dateActionOf(c);
  if (action === "open") return <OpenChatButton c={c} />;

  return (
    <div className="flex gap-2">
      {action === "setDay" ? (
        <Button
          className="h-11 flex-1"
          onClick={() => nav.open({ screen: "plan", matchId: c.matchId })}
        >
          <Icons.CalendarHeart /> {t("dates.setDay")}
        </Button>
      ) : (
        <Button
          className="h-11 flex-1"
          onClick={() => void confirmDate(c.matchId)}
        >
          <Icons.CalendarCheck /> {t("chat.confirm")}
        </Button>
      )}
      {/* The chat stays one tap away, without competing with the action. */}
      <Button
        size="icon"
        variant="ghost"
        className="size-11 shrink-0"
        aria-label={t("dates.openChatWith", { name: c.name })}
        onClick={() => nav.open({ screen: "chat", matchId: c.matchId })}
      >
        <Icons.MessageCircle />
      </Button>
    </div>
  );
};

/** Secondary on purpose: the filled buttons are for dates that still need the user. */
const OpenChatButton = ({ c }: { c: Conversation }) => {
  const { t } = useT();
  const nav = useNav();
  return (
    <Button
      variant="secondary"
      className="h-11 w-full"
      onClick={() => nav.open({ screen: "chat", matchId: c.matchId })}
    >
      <Icons.MessageCircle /> {t("dates.openChat")}
    </Button>
  );
};
