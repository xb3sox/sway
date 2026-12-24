import { useEffect, useId, useMemo, useRef, useState } from "react";

import { intlLocale } from "@workspace/shared/utils";
import { cn } from "@workspace/ui";
import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";
import { Input } from "@workspace/ui-web/input";

import {
  AiNotice,
  DraftProblem,
  FreeDraftsLeft,
  useNeedsAi,
} from "~/modules/yovlo/components/panel/ai-notice";
import {
  Avatar,
  Card,
  DatePill,
  HIT,
  RadioGroup,
  ScreenHeader,
  Section,
  useNav,
} from "~/modules/yovlo/components/panel/kit";
import { draftFor } from "~/modules/yovlo/lib/ai";
import { dateLabel } from "~/modules/yovlo/lib/dates-view";
import { useConversations, useT } from "~/modules/yovlo/lib/hooks";
import { whenOf } from "~/modules/yovlo/lib/journey";
import { draftErrorKey } from "~/modules/yovlo/lib/llm";
import { planSummary, dayKey, slotError } from "~/modules/yovlo/lib/plan-view";
import { useSendStates } from "~/modules/yovlo/lib/send-state";
import { isResting } from "~/modules/yovlo/lib/sends";
import { storage } from "~/modules/yovlo/lib/storage";
import { unsentPlans } from "~/modules/yovlo/lib/unsent";

import { BoxLabel, sendNow } from "./chat";

import type { DraftErrorKey } from "~/modules/yovlo/lib/llm";
import type { Conversation, Outbox } from "~/modules/yovlo/lib/storage";

const KINDS = [
  ["coffee", Icons.Coffee],
  ["dinner", Icons.Utensils],
  ["activity", Icons.Mountain],
] as const;
const TIMES = ["13:00", "16:00", "19:00", "21:00"] as const;

/** Next 7 days as [iso date, label], plus the planned day when it is later. */
const days = (locale: string, planned: Date | null) => {
  const list = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return d;
  });
  if (planned && !list.some((d) => dayKey(d) === dayKey(planned)))
    list.push(planned);
  return list.map(
    (d, i) =>
      [
        dayKey(d),
        new Intl.DateTimeFormat(intlLocale(locale), {
          weekday: "short",
          day: "numeric",
          ...(i > 6 && { month: "short" }),
        }).format(d),
      ] as const,
  );
};

/** The time already planned, or null when there is none or it has passed. */
const upcoming = (when: string | undefined) => {
  const at = whenOf(when);
  return at !== null && at > Date.now() ? new Date(at) : null;
};

const focusOnMount = (node: HTMLButtonElement | null) => node?.focus();

/** Plan a date: what, where, when → an invitation to edit and send. */
export const PlanDate = ({
  matchId,
  retry,
}: {
  matchId: string;
  retry?: Outbox;
}) => {
  const conversations = useConversations();
  const c = conversations.find((x) => x.matchId === matchId);
  return c ? (
    <PlanForm key={matchId} c={c} conversations={conversations} retry={retry} />
  ) : (
    <ScreenHeader title="" />
  );
};

const PlanForm = ({
  c,
  conversations,
  retry,
}: {
  c: Conversation;
  conversations: Conversation[];
  retry?: Outbox;
}) => {
  const { t, locale } = useT();
  const nav = useNav();
  const matchId = c.matchId;
  // The form as the user left it, unless they came to retry a failed send.
  const [left] = useState(() => {
    const plan = retry ? undefined : unsentPlans.get(matchId);
    // Sent and arrived (the date is set after the tap): nothing left to keep.
    return plan?.sentAt && c.date && c.date.at >= plan.sentAt
      ? undefined
      : plan;
  });
  const [planned] = useState(() =>
    left
      ? upcoming(`${left.day}T${left.time}`)
      : upcoming(retry?.plan?.when ?? c.date?.when),
  );
  const week = useMemo(() => days(locale, planned), [locale, planned]);
  const plannedTime = planned?.toTimeString().slice(0, 5);
  const times: string[] = [...TIMES];
  if (plannedTime && !times.includes(plannedTime))
    times.splice(0, times.length, ...[...times, plannedTime].toSorted());
  const [kind, setKind] = useState<(typeof KINDS)[number][0]>(
    left?.kind ?? "coffee",
  );
  const [removing, setRemoving] = useState(false);
  const [place, setPlace] = useState(
    left?.place ?? retry?.plan?.place ?? c.date?.place ?? "",
  );
  const [day, setDay] = useState(planned ? dayKey(planned) : week[1]![0]);
  const [time, setTime] = useState(plannedTime ?? "19:00");
  const [text, setText] = useState(left?.text ?? retry?.text ?? "");
  const [issue, setIssue] = useState<
    "plan.future" | "plan.conflict" | "plan.busy" | null
  >(null);
  /** The invitation as YOVLO wrote it, to tell a sent-as-is from an edited one. */
  const [written, setWritten] = useState(left?.written ?? retry?.text ?? "");
  // The user's own invitation, when a rewrite took its place.
  const [previous, setPrevious] = useState(left?.previous);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<DraftErrorKey | null>(null);
  const needsAi = useNeedsAi(failed);
  const placeId = useId();
  const textId = useId();
  const errorId = useId();

  const dayLabel = week.find(([d]) => d === day)?.[1] ?? day;
  const when = new Date(`${day}T${time}`).toISOString();
  const summary = planSummary(when, place, locale);
  // The date they said yes to, as it is; any change is a new plan again.
  const isSettled =
    !!c.date &&
    dateLabel(c.date) === "confirmed" &&
    planned !== null &&
    day === dayKey(new Date(whenOf(c.date.when) ?? 0)) &&
    time === new Date(whenOf(c.date.when) ?? 0).toTimeString().slice(0, 5) &&
    place.trim() === (c.date.place ?? "").trim();

  const details = JSON.stringify([kind, when, place.trim(), c.messages.length]);
  /** What the invitation was last checked against: the plan and the chat. */
  const [reviewed, setReviewed] = useState(
    left?.reviewed ?? (retry ? details : ""),
  );
  // Only what the user changed is kept: an untouched form starts fresh.
  const touched = useRef(Boolean(left));
  const first = useRef({ details, text });
  /** The box right now, for a rewrite that ends after more typing. */
  const latest = useRef(text);
  useEffect(() => {
    latest.current = text;
    if (details !== first.current.details || text !== first.current.text)
      touched.current = true;
    if (touched.current)
      unsentPlans.set(matchId, {
        kind,
        place,
        day,
        time,
        text,
        written,
        previous,
        reviewed,
        // Still the plan that was sent, not a changed one.
        sentAt:
          details === first.current.details && text === first.current.text
            ? left?.sentAt
            : undefined,
      });
  }, [
    matchId,
    details,
    kind,
    place,
    day,
    time,
    text,
    written,
    previous,
    reviewed,
    left,
  ]);
  const stale = details !== reviewed;
  const { log, box: boxOf } = useSendStates();
  const justSent = isResting(log, c, "panel");
  const state = boxOf(c, text);
  const refocus = useRef(false);
  const check = (list: typeof conversations) =>
    slotError(
      when,
      list.filter((x) => x.matchId !== matchId).map((x) => x.date?.when),
    );
  const invalid = check(conversations);
  const problem = invalid ?? issue;

  const write = async () => {
    const error = check(conversations);
    if (error) {
      setIssue(error);
      return;
    }
    setIssue(null);
    setBusy(true);
    setFailed(null);
    try {
      const plan = `${kind}${place ? ` at ${place}` : ""}, ${dayLabel} at ${time}`;
      const result = await draftFor(c, "date", plan);
      if (result.text) {
        const mine = latest.current;
        // A retried text counts as the user's: it may have been edited.
        if (mine.trim() && (mine !== written || mine === retry?.text))
          setPrevious(mine);
        setText(result.text);
        setReviewed(details);
        setWritten(result.text);
      } else setFailed(draftErrorKey(result.error));
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    if (busy || stale || justSent || state !== "draft") return;
    setBusy(true);
    try {
      const list = await storage.getConversations();
      const error = check(list);
      if (error) {
        setIssue(error);
        return;
      }
      const current = list.find((x) => x.matchId === matchId);
      if (
        !current ||
        current.flags?.length ||
        current.messages.length !== c.messages.length
      ) {
        setIssue("plan.busy");
        return;
      }
      const body = text.trim();
      const sentAt = Date.now();
      const queued = await sendNow(
        current,
        body,
        written,
        body === retry?.text ? retry.as : undefined,
        { when, place: place.trim() },
      );
      if (queued) {
        // Queued is not sent: kept until it arrives, in case it fails.
        unsentPlans.set(matchId, {
          kind,
          place,
          day,
          time,
          text,
          written,
          previous,
          reviewed,
          sentAt,
        });
        nav.back();
      } else setIssue("plan.busy");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader title={t("plan.title", { name: c.name })} />

      {c.date ? (
        removing ? (
          <Card className="flex flex-col gap-2">
            <p role="alert" className="text-sm">
              {t("plan.removeHint")}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                ref={focusOnMount}
                variant="outline"
                className="min-h-11"
                onClick={() => {
                  refocus.current = true;
                  setRemoving(false);
                }}
              >
                {t("plan.keep")}
              </Button>
              <Button
                className="min-h-11"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await storage.updateConversation(matchId, (current) =>
                      current.date?.at === c.date?.at
                        ? { ...current, date: undefined }
                        : current,
                    );
                    unsentPlans.set(matchId, undefined);
                    nav.back();
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {t("plan.remove")}
              </Button>
            </div>
          </Card>
        ) : (
          <Button
            ref={(node) => {
              if (node && refocus.current) node.focus();
              refocus.current = false;
            }}
            variant="outline"
            className="min-h-11 self-start"
            onClick={() => setRemoving(true)}
          >
            {t("plan.remove")}
          </Button>
        )
      ) : null}
      <Section title={t("plan.who")}>
        <div className="flex items-center gap-3">
          <Avatar name={c.name} photo={c.photo} />
          <span className="min-w-0 flex-1 truncate text-sm font-medium">
            {c.name}
          </span>
          {c.date ? <DatePill date={c.date} /> : null}
        </div>
      </Section>

      <Section title={t("plan.what")}>
        <RadioGroup label={t("plan.what")} className="grid grid-cols-3 gap-2">
          {KINDS.map(([k, Icon]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => setKind(k)}
              className={cn(
                "flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border px-1 text-xs font-medium transition-colors",
                kind === k
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-muted-foreground hover:border-primary/50",
              )}
            >
              <Icon className="size-5" /> {t(`plan.${k}`)}
            </button>
          ))}
        </RadioGroup>
      </Section>

      <Section title={t("plan.when")}>
        <Chips label={t("plan.day")}>
          {week.map(([d, label]) => (
            <Chip
              key={d}
              radio
              on={day === d}
              onClick={() => {
                setIssue(null);
                setDay(d);
              }}
            >
              {label}
            </Chip>
          ))}
        </Chips>
        <Chips label={t("plan.time")}>
          {times.map((h) => (
            <Chip
              key={h}
              radio
              on={time === h}
              onClick={() => {
                setIssue(null);
                setTime(h);
              }}
            >
              {new Intl.DateTimeFormat(intlLocale(locale), {
                hour: "numeric",
                ...(!h.endsWith(":00") && { minute: "2-digit" }),
              }).format(new Date(`2000-01-01T${h}`))}
            </Chip>
          ))}
        </Chips>
      </Section>

      <Section title={t("plan.where")}>
        {/* "Where" already titles the section: the label is for screen
            readers, the hint sits in the field. */}
        <label htmlFor={placeId} className="sr-only">
          {t("plan.placeHint")}
        </label>
        <div className="relative">
          <Icons.MapPin className="text-muted-foreground pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2" />
          <Input
            id={placeId}
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            dir="auto"
            autoComplete="off"
            placeholder={t("plan.placeHint")}
            className="h-11 px-9"
          />
        </div>
        {c.insight?.dateIdeas.length ? (
          <div className="flex flex-wrap gap-x-1.5 gap-y-3.5">
            {c.insight.dateIdeas.slice(0, 3).map((idea) => (
              <Chip
                key={idea}
                on={place === idea}
                onClick={() => setPlace(idea)}
              >
                <Icons.Sparkles className="size-3 shrink-0" />
                <span className="min-w-0 break-words">{idea}</span>
              </Chip>
            ))}
          </div>
        ) : null}
      </Section>

      <Section
        title={t("plan.summary")}
        action={
          summary ? (
            <span className="flex items-center gap-1 text-xs font-medium">
              {isSettled ? (
                <Icons.Check aria-hidden className="size-3 shrink-0" />
              ) : (
                <Icons.Clock aria-hidden className="size-3 shrink-0" />
              )}
              {t(isSettled ? "date.confirmed" : "plan.unconfirmed")}
            </span>
          ) : null
        }
      >
        {summary ? (
          <Card
            className={cn(
              "flex flex-col gap-1 border-transparent",
              isSettled
                ? "bg-success text-success-foreground"
                : "bg-draft text-draft-foreground",
            )}
          >
            <span className="text-base font-semibold">{summary.when}</span>
            {summary.place ? (
              <span className="flex min-w-0 items-center gap-1 text-sm">
                <Icons.MapPin className="size-3.5 shrink-0" />
                <span className="min-w-0 break-words">{summary.place}</span>
              </span>
            ) : null}
          </Card>
        ) : (
          <p className="text-muted-foreground text-sm">{t("dates.noDay")}</p>
        )}
      </Section>

      {problem ? (
        <p role="alert" className="text-destructive text-sm">
          {t(problem)}
        </p>
      ) : null}
      {written ? (
        <Card className="flex flex-col gap-2">
          <label
            id={`${textId}-state`}
            htmlFor={textId}
            className="flex items-center gap-1.5 text-sm font-semibold"
          >
            <BoxLabel state={state} isInvite />
          </label>
          <textarea
            id={textId}
            // "Sent" alone would not name the box.
            aria-label={state === "draft" ? undefined : t("chat.yourMessage")}
            aria-describedby={`${textId}-state`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            dir="auto"
            className={cn(
              "focus-visible:ring-ring/50 w-full resize-none rounded-2xl rounded-ee-md border px-3 py-2 text-[15px] outline-none focus-visible:ring-[3px]",
              state === "draft"
                ? "border-draft-edge bg-draft text-draft-foreground"
                : "border-input bg-transparent",
            )}
          />
          {previous && previous !== text ? (
            <Button
              size="sm"
              variant="outline"
              className="h-11 self-start"
              disabled={busy}
              onClick={() => {
                setPrevious(text === written ? undefined : text);
                setText(previous);
                // Written for another plan, maybe: ask to check it again.
                setReviewed("");
              }}
            >
              <Icons.RotateCcw /> {t("chat.undoChoice")}
            </Button>
          ) : null}
          {stale ? (
            <>
              <p role="status" className="text-sm">
                {t("plan.changed")}
              </p>
              <Button
                size="lg"
                className="h-11 w-full"
                disabled={busy || !!invalid || !text.trim()}
                onClick={() => setReviewed(details)}
              >
                {t("plan.useText")}
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="h-11 w-full"
                disabled={busy || !!invalid}
                onClick={() => void write()}
              >
                {busy ? (
                  <Icons.Loader2 className="animate-spin" />
                ) : (
                  <Icons.Sparkles />
                )}
                {busy ? t("chat.writing") : t("plan.rewrite")}
              </Button>
            </>
          ) : (
            <>
              <Button
                size="lg"
                className="h-11 w-full"
                disabled={busy || !!invalid || justSent || state !== "draft"}
                onClick={() => void send()}
              >
                <Icons.SendHorizontal className="rtl:rotate-180" />{" "}
                {t("chat.sendInvite")}
              </Button>
              <p className="text-muted-foreground text-xs">
                {justSent
                  ? t("chat.justSent", { name: c.name })
                  : t("chat.sendNote")}
              </p>
              <FreeDraftsLeft />
            </>
          )}
        </Card>
      ) : (
        <div className="bg-background sticky bottom-20 z-[5] border-t pt-2 pb-1">
          {needsAi && !busy ? (
            <AiNotice
              isAnswer
              onReady={() => setFailed(null)}
              tryWriting={{
                label: t("plan.write"),
                isDisabled: !!invalid,
                onWrite: () => void write(),
              }}
            />
          ) : (
            <Button
              size="lg"
              className="h-auto min-h-11 w-full whitespace-normal"
              disabled={busy || !!invalid}
              aria-describedby={failed ? errorId : undefined}
              onClick={() => void write()}
            >
              {busy ? (
                <Icons.Loader2 className="animate-spin" />
              ) : (
                <Icons.Sparkles />
              )}
              {busy ? t("chat.writing") : t("plan.write")}
            </Button>
          )}
          <FreeDraftsLeft />
        </div>
      )}
      <DraftProblem
        id={errorId}
        failed={failed}
        hasNotice={!written}
        onReady={() => setFailed(null)}
      />
    </div>
  );
};

/** A labelled group of chips that wrap onto lines. */
const Chips = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <div className="flex flex-col gap-1.5">
    <span aria-hidden className="text-muted-foreground text-xs">
      {label}
    </span>
    <RadioGroup label={label} className="flex flex-wrap gap-x-1.5 gap-y-3.5">
      {children}
    </RadioGroup>
  </div>
);

/** One choice: a radio inside a picker (one of many), else a toggle button. */
const Chip = ({
  on,
  radio,
  onClick,
  children,
}: {
  on: boolean;
  radio?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) => (
  <button
    type="button"
    role={radio ? "radio" : undefined}
    aria-checked={radio ? on : undefined}
    aria-pressed={radio ? undefined : on}
    onClick={onClick}
    className={cn(
      HIT,
      "inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors",
      on
        ? "bg-primary text-primary-foreground border-primary"
        : "bg-card text-foreground hover:border-primary/60",
    )}
  >
    {children}
  </button>
);
