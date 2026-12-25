import { useMemo, useState } from "react";

import { intlLocale } from "@workspace/shared/utils";
import { cn } from "@workspace/ui";
import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import {
  AI_NEED_TEXT,
  AiNotice,
} from "~/modules/yovlo/components/panel/ai-notice";
import {
  Avatar,
  Card,
  DatePill,
  DraftLine,
  EmptyState,
  HIT,
  MODE_ICONS,
  Pill,
  ROWS,
  Row,
  Section,
  ago,
  lastLine,
  useNav,
} from "~/modules/yovlo/components/panel/kit";
import { openChat } from "~/modules/yovlo/components/panel/shared";
import { TesterSurvey } from "~/modules/yovlo/components/panel/survey";
import { useAiNeed } from "~/modules/yovlo/lib/ai-need";
import { withTriage } from "~/modules/yovlo/lib/analyze";
import { dateLabel } from "~/modules/yovlo/lib/dates-view";
import { swipeActionLabel } from "~/modules/yovlo/lib/deal-breakers";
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
import { datesOf, whenOf } from "~/modules/yovlo/lib/journey";
import { useSendStates } from "~/modules/yovlo/lib/send-state";
import { hasAuto, isAllOff, modeOf } from "~/modules/yovlo/lib/storage";
import { setPaused } from "~/modules/yovlo/lib/telemetry";

import type { Move } from "~/modules/yovlo/lib/learn";
import type { ActivityKind } from "~/modules/yovlo/lib/storage";

/** Today: what YOVLO is doing, what needs you, what just happened. */
export const Today = () => {
  const { t, locale } = useT();
  const nav = useNav();
  const profile = useProfile();
  const aiOk = useAiOk();
  const away = useAway();
  const raw = useSiteConversations();
  // Re-triage at render: ages move on even without a sync.
  const conversations = useMemo(() => raw.map((c) => withTriage(c)), [raw]);
  const { moves: movesOf, out } = useSendStates();
  const moves = movesOf(conversations);
  // Nobody knows if these went out: only the user can look.
  const toCheck = conversations.filter((c) => out(c)?.state === "unsure");
  // One recommendation leads; the rest wait below it.
  const [next, ...later] = moves;
  // Confirmed only: a proposal that is unanswered or unsent is not a date yet.
  const upcoming = datesOf(conversations).upcoming.find(
    (c) => c.date?.stage === "confirmed",
  );
  // Stored as an instant: shown in the user's own time, like the Dates screen.
  const upcomingAt = whenOf(upcoming?.date?.when);
  const hour = new Date().getHours();
  const greeting =
    hour < 12
      ? "today.morning"
      : hour < 18
        ? "today.afternoon"
        : "today.evening";

  return (
    <div className="flex flex-col gap-3">
      <h1 className="text-3xl leading-tight font-extrabold tracking-tight text-balance rtl:tracking-normal">
        {t(greeting)}
        {profile?.name ? `, ${profile.name}` : ""}
      </h1>

      <StatusCard />

      {aiOk === false ? <AiBanner /> : null}

      {next ? (
        <NextMove key={next.conversation.matchId} move={next} />
      ) : toCheck.length ? null : conversations.length ? (
        <EmptyState icon={<Icons.PartyPopper />} text={t("today.caughtUp")} />
      ) : (
        <EmptyState
          icon={<Icons.MessageCircle />}
          text={t("today.empty")}
          action={
            // Away, the status card above already has this button.
            away ? undefined : (
              <Button size="sm" className={HIT} onClick={() => openChat()}>
                <Icons.ExternalLink /> {t("common.openTinder")}
              </Button>
            )
          }
        />
      )}

      {later.length || toCheck.length ? (
        <Section title={next ? t("today.alsoNeedsYou") : undefined}>
          <ul className={ROWS}>
            {toCheck.map((c) => (
              <li key={`check-${c.matchId}`}>
                <Row
                  name={c.name}
                  photo={c.photo}
                  title={c.name}
                  subtitle={
                    <span className="whitespace-normal">
                      {t("chat.status.unsure")}
                    </span>
                  }
                  right={<Icons.CircleAlert aria-hidden className="size-4" />}
                  onClick={() =>
                    nav.open({ screen: "chat", matchId: c.matchId })
                  }
                />
              </li>
            ))}
            {later.map((m) => (
              <li key={m.conversation.matchId}>
                <LaterRow move={m} />
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {upcoming ? (
        <Section title={t("today.comingUp")}>
          <Row
            name={upcoming.name}
            photo={upcoming.photo}
            title={
              <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span className="min-w-[4ch] truncate">
                  {t("dates.with", { name: upcoming.name })}
                </span>
                {upcoming.date ? <DatePill date={upcoming.date} /> : null}
              </span>
            }
            subtitle={[
              upcomingAt === null
                ? t("dates.noDay")
                : shortDate(locale).format(upcomingAt),
              upcoming.date?.place,
            ]
              .filter(Boolean)
              .join(" · ")}
            onClick={() => nav.go("dates")}
          />
        </Section>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ["matches", Icons.Heart],
            ["insights", Icons.BarChart3],
          ] as const
        ).map(([key, Icon]) => (
          <Button
            key={key}
            variant="outline"
            className="h-auto min-h-11 min-w-0 rounded-full px-2 whitespace-normal"
            onClick={() => nav.go(key)}
          >
            <Icon aria-hidden />
            {t(`tab.${key}`)}
          </Button>
        ))}
      </div>

      <RecentActivity />
      <TesterSurvey />
    </div>
  );
};

/** The last draft found no AI: one line that leads on. */
const AiBanner = () => {
  const { t } = useT();
  const nav = useNav();
  const { need } = useAiNeed();
  const [isOpen, setIsOpen] = useState(false);
  // These two are solved right here, the others in Settings.
  const opensHere = need === "cloudOff" || need === "paymentDue";
  if (opensHere && isOpen)
    return (
      <Card className="p-3">
        <AiNotice isAnswer />
      </Card>
    );

  return (
    <button
      type="button"
      aria-expanded={opensHere ? false : undefined}
      onClick={() =>
        opensHere
          ? setIsOpen(true)
          : nav.open({ screen: "settings", tab: "app" })
      }
      className="bg-muted text-foreground flex min-h-11 items-center justify-between gap-2 rounded-xl px-3 py-0.5 text-start text-sm font-medium"
    >
      <span className="flex items-center gap-2">
        <Icons.Zap className="size-4 shrink-0" />{" "}
        {t(
          need && need !== "connect" && need !== "signIn"
            ? AI_NEED_TEXT[need]
            : "ai.banner",
        )}
      </span>
      <Icons.ArrowRight
        className={cn(
          "size-4 shrink-0",
          opensHere ? "rotate-90" : "rtl:rotate-180",
        )}
      />
    </button>
  );
};

/** A move that waits below the first one. */
const LaterRow = ({ move: { kind, conversation: c } }: { move: Move }) => {
  const { t } = useT();
  const nav = useNav();
  const title = t(`move.${kind}`, { name: c.name });
  const pending =
    c.date && dateLabel(c.date) !== "confirmed" ? (
      <DatePill date={c.date} />
    ) : null;

  return (
    <Row
      matchId={c.matchId}
      name={c.name}
      photo={c.photo}
      // Beside their last words where they show, so the row stays two lines.
      title={
        pending && c.draft ? (
          <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <span className="min-w-[4ch] truncate">{title}</span>
            {pending}
          </span>
        ) : (
          title
        )
      }
      draft={c.draft?.text}
      subtitle={
        pending ? (
          <>
            {pending} <bdi>{lastLine(c, t("common.you"))}</bdi>
          </>
        ) : (
          lastLine(c, t("common.you"))
        )
      }
      right={
        // "Reply to X is ready" already says it: no second "Ready".
        c.draft && kind !== "send" ? (
          <Pill tone="draft">
            <Icons.Pencil /> {t("chat.ready")}
          </Pill>
        ) : null
      }
      onClick={() => nav.open({ screen: "chat", matchId: c.matchId })}
    />
  );
};

/** The one thing worth doing now, with its own primary button. */
const NextMove = ({ move }: { move: Move }) => {
  const { t, locale } = useT();
  const nav = useNav();
  const c = move.conversation;
  const plan = c.date && dateLabel(c.date) !== "confirmed" ? c.date : null;
  const planAt = whenOf(plan?.when);
  // The button does what it says: planning opens the planner, writing starts.
  const cta =
    move.kind !== "confirm" && c.draft
      ? c.draft.kind === "date"
        ? "reviewInvite"
        : "review"
      : move.kind === "send"
        ? "review"
        : move.kind;
  const open = () =>
    nav.open(
      cta === "date"
        ? { screen: "plan", matchId: c.matchId }
        : {
            screen: "chat",
            matchId: c.matchId,
            write: cta === "reply" || cta === "revive",
          },
    );

  return (
    // The one card with a strong outline: nothing else competes with it.
    <Card className="border-input flex flex-col gap-3 rounded-3xl px-5 py-4">
      <span className="text-muted-foreground text-xs font-semibold">
        {t("today.nextMove")}
      </span>
      <div className="flex items-center gap-3">
        <Avatar name={c.name} photo={c.photo} className="size-12" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-lg leading-snug font-bold wrap-anywhere">
            {t(`move.${move.kind}`, { name: c.name })}
          </span>
          {c.draft ? (
            <DraftLine
              text={c.draft.text}
              // "Reply to X is ready" already says it.
              label={
                move.kind === "send"
                  ? undefined
                  : t(
                      c.draft.kind === "date"
                        ? "plan.invitationUnsent"
                        : "chat.draftUnsent",
                    )
              }
            />
          ) : (
            <span
              dir="auto"
              className="text-muted-foreground line-clamp-2 text-sm"
            >
              {lastLine(c, t("common.you"))}
            </span>
          )}
        </span>
      </div>
      {plan ? (
        <div className="bg-draft text-draft-foreground min-w-0 rounded-xl px-3.5 py-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold">
            <Icons.Clock aria-hidden className="size-3.5 shrink-0" />
            {t("plan.unconfirmed")}
          </p>
          <p className="truncate text-sm">
            <strong className="font-semibold">
              {planAt === null
                ? t("dates.noDay")
                : shortDate(locale).format(planAt)}
            </strong>
            {plan.place ? ` · ${plan.place}` : null}
          </p>
        </div>
      ) : null}
      <Button className="h-12 w-full rounded-full" onClick={open}>
        {cta === "date" || cta === "confirm" ? (
          <Icons.CalendarHeart />
        ) : (
          <Icons.MessageCircle />
        )}
        {t(`today.cta.${cta}`)}
      </Button>
    </Card>
  );
};

const shortDate = (locale: string) =>
  new Intl.DateTimeFormat(intlLocale(locale), {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

/** Why YOVLO can't reach Tinder now: no tab, or signed out. */
const useAway = () => {
  const tinder = useTinderOpen();
  const loggedOut = useTinderLoggedOut();
  return tinder === false ? "coaching" : loggedOut ? "loggedOut" : null;
};

/** Mode + running/paused + one big Pause. Without a tinder tab: coaching only. */
const StatusCard = () => {
  const { t } = useT();
  const nav = useNav();
  const { actions } = useSettings();
  const { paused } = useAutomation();
  const swipe = useAutoSwipe();
  const tinder = useTinderOpen();
  const away = useAway();
  const mode = modeOf(actions);
  const automated = !isAllOff(actions);
  const running = automated && !paused && tinder !== false;

  if (away) {
    return (
      <Card
        role="status"
        className="flex flex-wrap items-center gap-x-2 gap-y-3 p-3"
      >
        <span
          aria-hidden
          className="bg-muted text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded-xl"
        >
          <Icons.Flame className="size-5" />
        </span>
        {/* Under this width the button drops to its own line, not the words. */}
        <span className="flex min-w-28 flex-1 flex-col gap-0.5">
          <span className="text-sm font-semibold">{t(`status.${away}`)}</span>
          <span className="text-muted-foreground text-xs">
            {t(`status.${away}Desc`)}
          </span>
        </span>
        <Button
          size="sm"
          variant="secondary"
          className={cn(HIT, "ms-auto shrink-0")}
          onClick={() => openChat()}
        >
          {t("common.openTinder")}
        </Button>
      </Card>
    );
  }

  const line = paused
    ? t("status.pausedLine")
    : actions.swipe === "auto" && swipe.status !== "idle"
      ? `${t(`swipe.${swipe.status}`)}${swipe.lastAction ? ` · ${swipeActionLabel(swipe.lastAction, t)}` : ""}`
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
          The mode itself is changed in one place: Settings > Control. */}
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
