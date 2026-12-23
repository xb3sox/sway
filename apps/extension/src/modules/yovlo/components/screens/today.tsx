import { useMemo } from "react";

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
  MODE_ICONS,
  Pill,
  Row,
  Section,
  ago,
  lastLine,
  useNav,
} from "~/modules/yovlo/components/panel/kit";
import { openChat } from "~/modules/yovlo/components/panel/shared";
import { TesterSurvey } from "~/modules/yovlo/components/panel/survey";
import { withTriage } from "~/modules/yovlo/lib/analyze";
import {
  useActivity,
  useAiOk,
  useAutomation,
  useAutoSwipe,
  useSiteConversations,
  useProfile,
  useSettings,
  useT,
  useTinderLoggedOut,
  useTinderOpen,
} from "~/modules/yovlo/lib/hooks";
import {
  chatsOf,
  datesOf,
  matchesOf,
  whenOf,
} from "~/modules/yovlo/lib/journey";
import { nextMoves } from "~/modules/yovlo/lib/learn";
import { hasAuto, isAllOff, modeOf } from "~/modules/yovlo/lib/storage";
import { setPaused } from "~/modules/yovlo/lib/telemetry";

import type { Tab } from "~/modules/yovlo/components/panel/kit";
import type { ActivityKind } from "~/modules/yovlo/lib/storage";

/** Today: what YOVLO is doing, what needs you, what just happened. */
export const Today = () => {
  const { t, locale } = useT();
  const nav = useNav();
  const profile = useProfile();
  const aiOk = useAiOk();
  const raw = useSiteConversations();
  // Re-triage at render: ages move on even without a sync.
  const conversations = useMemo(() => raw.map((c) => withTriage(c)), [raw]);
  const moves = useMemo(() => nextMoves(conversations), [conversations]);
  // One recommendation leads; the rest wait below it.
  const [next, ...later] = moves;
  // Confirmed only: a proposal that is unanswered or unsent is not a date yet.
  const upcoming = datesOf(conversations).upcoming.find(
    (c) => c.date?.stage === "confirmed",
  );
  // Stored as an instant: shown in the user's own time, like the Dates screen.
  const upcomingAt = whenOf(upcoming?.date?.when);
  const dateFormat = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
  const hour = new Date().getHours();
  const greeting =
    hour < 12
      ? "today.morning"
      : hour < 18
        ? "today.afternoon"
        : "today.evening";

  const stats: Array<[Tab, typeof Icons.Heart, number, string]> = [
    [
      "matches",
      Icons.Heart,
      matchesOf(conversations).length,
      t("stat.matches"),
    ],
    [
      "chats",
      Icons.MessageCircle,
      chatsOf(conversations).length,
      t("stat.chats"),
    ],
    [
      "dates",
      Icons.CalendarHeart,
      datesOf(conversations).upcoming.length,
      t("stat.dates"),
    ],
  ];

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold tracking-tight">
        {t(greeting)}
        {profile?.name ? `, ${profile.name}` : ""}
      </h1>

      <StatusCard />
      <TesterSurvey />

      {aiOk === false ? (
        <button
          type="button"
          onClick={() => nav.open({ screen: "settings" })}
          className="bg-primary/10 text-primary flex min-h-11 items-center justify-between rounded-xl px-3 text-sm font-medium"
        >
          <span className="flex items-center gap-2">
            <Icons.Zap className="size-4" /> {t("ai.banner")}
          </span>
          <Icons.ArrowRight className="size-4 rtl:rotate-180" />
        </button>
      ) : null}

      {next ? (
        <NextMove key={next.conversation.matchId} move={next} />
      ) : conversations.length ? (
        <EmptyState icon={<Icons.PartyPopper />} text={t("today.caughtUp")} />
      ) : (
        <EmptyState
          icon={<Icons.MessageCircle />}
          text={t("today.empty")}
          action={
            <Button size="sm" className={HIT} onClick={() => openChat()}>
              <Icons.ExternalLink /> {t("common.openTinder")}
            </Button>
          }
        />
      )}

      {later.length ? (
        <Section title={t("today.alsoNeedsYou")}>
          {later.map((m) => (
            <Row
              key={m.conversation.matchId}
              name={m.conversation.name}
              photo={m.conversation.photo}
              title={t(`move.${m.kind}`, { name: m.conversation.name })}
              subtitle={
                m.conversation.draft?.text ??
                lastLine(m.conversation, t("common.you"))
              }
              right={
                // "Reply to X is ready" already says it: no second "Ready".
                m.conversation.draft && m.kind !== "send" ? (
                  <Pill tone="primary">{t("chat.ready")}</Pill>
                ) : null
              }
              onClick={() =>
                nav.open({ screen: "chat", matchId: m.conversation.matchId })
              }
            />
          ))}
        </Section>
      ) : null}

      {upcoming ? (
        <Section title={t("today.comingUp")}>
          <Row
            name={upcoming.name}
            photo={upcoming.photo}
            title={t("dates.with", { name: upcoming.name })}
            subtitle={[
              upcomingAt === null
                ? t("dates.noDay")
                : dateFormat.format(upcomingAt),
              upcoming.date?.place,
            ]
              .filter(Boolean)
              .join(" · ")}
            onClick={() => nav.go("dates")}
          />
        </Section>
      ) : null}

      <div className="grid grid-cols-3 gap-2">
        {stats.map(([tab, Icon, n, label]) => (
          <button
            key={tab}
            type="button"
            onClick={() => nav.go(tab)}
            className="bg-card hover:bg-accent/60 flex min-w-0 flex-col items-start gap-1 rounded-xl border p-3 text-start transition-colors"
          >
            <span className="flex items-center gap-1.5 text-lg font-semibold tabular-nums">
              <Icon className="text-primary size-4" /> {n}
            </span>
            <span className="text-muted-foreground w-full truncate text-xs">
              {label}
            </span>
          </button>
        ))}
      </div>

      {/* Tools for finding new people: useful, never urgent. */}
      <BoostTip />
      <FirstImpression />
      <HubSuggestions />

      <RecentActivity />
    </div>
  );
};

/** The one thing worth doing now, with its own primary button. */
const NextMove = ({ move }: { move: Move }) => {
  const { t } = useT();
  const nav = useNav();
  const c = move.conversation;
  const open = () => nav.open({ screen: "chat", matchId: c.matchId });

  return (
    <Card className="border-primary/30 bg-primary/5 flex flex-col gap-3">
      <span className="text-primary text-xs font-semibold">
        {t("today.nextMove")}
      </span>
      <div className="flex items-center gap-3">
        <Avatar name={c.name} photo={c.photo} className="size-12" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-base font-semibold">
            {t(`move.${move.kind}`, { name: c.name })}
          </span>
          <span
            dir="auto"
            className="text-muted-foreground line-clamp-2 text-sm"
          >
            {c.draft?.text ?? lastLine(c, t("common.you"))}
          </span>
        </span>
      </div>
      <Button className="h-11 w-full" onClick={open}>
        <Icons.MessageCircle />
        {c.draft ? t("today.review") : t("today.openChat")}
      </Button>
    </Card>
  );
};

type Move = ReturnType<typeof nextMoves>[number];

/** Mode + running/paused + one big Pause. Without a tinder tab: coaching only. */
const StatusCard = () => {
  const { t } = useT();
  const nav = useNav();
  const { actions } = useSettings();
  const { paused } = useAutomation();
  const swipe = useAutoSwipe();
  const tinder = useTinderOpen();
  const loggedOut = useTinderLoggedOut();
  const mode = modeOf(actions);
  const automated = !isAllOff(actions);
  const running = automated && !paused && tinder !== false;

  if (tinder === false) {
    return (
      <Card className="flex flex-wrap items-center gap-3">
        <span className="bg-muted-foreground size-2.5 shrink-0 rounded-full" />
        <span className="flex min-w-40 flex-1 flex-col">
          <span className="text-sm font-medium">{t("status.coaching")}</span>
          <span className="text-muted-foreground text-xs">
            {t("status.coachingDesc")}
          </span>
        </span>
        <Button
          size="sm"
          variant="outline"
          className={cn(HIT, "ms-auto")}
          onClick={() => openChat()}
        >
          <Icons.ExternalLink /> {t("common.openTinder")}
        </Button>
      </Card>
    );
  }

  if (tinder && loggedOut) {
    return (
      <Card role="status" className="flex flex-wrap items-center gap-3">
        <span className="bg-muted-foreground size-2.5 shrink-0 rounded-full" />
        <span className="flex min-w-40 flex-1 flex-col">
          <span className="text-sm font-medium">{t("status.loggedOut")}</span>
          <span className="text-muted-foreground text-xs">
            {t("status.loggedOutDesc")}
          </span>
        </span>
        <Button
          size="sm"
          variant="outline"
          className={cn(HIT, "ms-auto")}
          onClick={() => openChat()}
        >
          <Icons.ExternalLink /> {t("common.openTinder")}
        </Button>
      </Card>
    );
  }

  const line = paused
    ? t("status.pausedLine")
    : actions.swipe === "auto" && swipe.status !== "idle"
      ? `${t(`swipe.${swipe.status}`)}${swipe.lastAction ? ` · ${swipe.lastAction}` : ""}`
      : t(automated ? `status.${mode}Line` : "status.offLine");
  const Icon = paused
    ? Icons.Pause
    : mode === "custom"
      ? Icons.Settings2
      : MODE_ICONS[mode];

  return (
    <Card
      role="status"
      className={cn(
        "flex items-center gap-3 transition-colors duration-300",
        // The breathing edge, like on the Tinder tab: YOVLO acts by itself.
        running && hasAuto(actions) && "yovlo-live border-primary/30",
        paused && "bg-muted/40",
      )}
    >
      {/* Mode icon; a live dot on its corner while YOVLO is working. */}
      <span
        aria-hidden
        className={cn(
          "relative flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors duration-300",
          running
            ? "bg-primary text-primary-foreground"
            : "bg-muted text-muted-foreground",
        )}
      >
        <Icon className="size-5" />
        {running ? (
          <span className="absolute -end-0.5 -top-0.5 flex size-3">
            <span className="bg-success absolute inset-0 animate-ping rounded-full opacity-60 motion-reduce:hidden" />
            <span className="bg-success border-card relative size-3 rounded-full border-2" />
          </span>
        ) : null}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-semibold">
          {paused
            ? t("status.paused")
            : automated
              ? t("status.runningOn", { mode: t(`mode.${mode}`) })
              : t("status.off")}
        </span>
        <span className="text-muted-foreground line-clamp-2 text-xs">
          {line}
        </span>
      </span>
      {/* Pause lives in the header; paused, Resume is the one next step.
          The mode itself is changed in one place: Settings > Safety. */}
      {paused ? (
        <Button
          className="h-11 shrink-0 rounded-full px-4"
          onClick={() => void setPaused(false, "today")}
        >
          <Icons.Play />
          {t("status.resume")}
        </Button>
      ) : (
        <Button
          size="sm"
          variant="secondary"
          className={cn(HIT, "shrink-0")}
          onClick={() => nav.open({ screen: "settings", tab: "safety" })}
        >
          {t("mode.change")}
        </Button>
      )}
    </Card>
  );
};

const KIND_ICONS: Record<ActivityKind, typeof Icons.Heart> = {
  like: Icons.Heart,
  superLike: Icons.Star,
  pass: Icons.X,
  sent: Icons.Send,
  followUp: Icons.RotateCcw,
  invite: Icons.CalendarHeart,
  date: Icons.CalendarCheck,
};

const RecentActivity = () => {
  const { t, locale } = useT();
  const activity = useActivity();
  if (!activity.length) return null;

  return (
    <Section title={t("today.activity")}>
      <Card className="flex flex-col gap-2.5 py-2.5">
        {activity.slice(0, 4).map((a) => {
          const Icon = KIND_ICONS[a.kind];
          return (
            <div
              key={`${a.at}${a.kind}`}
              className="flex items-center gap-2.5 text-sm"
            >
              <Icon className="text-primary size-4 shrink-0" />
              <span className="min-w-0 flex-1 truncate">
                {t(`activity.${a.kind}`, { name: a.name })}
              </span>
              <span className="text-muted-foreground text-xs tabular-nums">
                {ago(a.at, locale)}
              </span>
            </div>
          );
        })}
      </Card>
    </Section>
  );
};
