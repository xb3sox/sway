import { useId, useMemo, useState } from "react";

import { cn } from "@workspace/ui";
import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";
import { Input } from "@workspace/ui-web/input";

import {
  Avatar,
  Card,
  HIT,
  Pill,
  RadioGroup,
  ScreenHeader,
  Section,
} from "~/modules/yovlo/components/panel/kit";
import { draftFor } from "~/modules/yovlo/lib/ai";
import { DATE_TONE, dateLabel } from "~/modules/yovlo/lib/dates-view";
import { useConversations, useT } from "~/modules/yovlo/lib/hooks";
import { draftErrorKey } from "~/modules/yovlo/lib/llm";
import { planSummary, dayKey } from "~/modules/yovlo/lib/plan-view";
import { storage } from "~/modules/yovlo/lib/storage";

import { sendNow } from "./chat";

import type { DraftErrorKey } from "~/modules/yovlo/lib/llm";

const KINDS = [
  ["coffee", Icons.Coffee],
  ["dinner", Icons.Utensils],
  ["activity", Icons.Mountain],
] as const;
const TIMES = ["13:00", "16:00", "19:00", "21:00"] as const;

/** Next 7 days as [iso date, label]. */
const days = (locale: string) =>
  Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return [
      dayKey(d),
      new Intl.DateTimeFormat(locale, {
        weekday: "short",
        day: "numeric",
      }).format(d),
    ] as const;
  });

/** Plan a date: what, where, when → an invitation to edit and send. */
export const PlanDate = ({ matchId }: { matchId: string }) => {
  const { t, locale } = useT();
  const c = useConversations().find((x) => x.matchId === matchId);
  const week = useMemo(() => days(locale), [locale]);
  const [kind, setKind] = useState<(typeof KINDS)[number][0]>("coffee");
  const [place, setPlace] = useState("");
  const [day, setDay] = useState(week[1]![0]);
  const [time, setTime] = useState<string>("19:00");
  const [text, setText] = useState("");
  /** The invitation as YOVLO wrote it, to tell a sent-as-is from an edited one. */
  const [written, setWritten] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<DraftErrorKey | null>(null);
  const placeId = useId();
  const textId = useId();
  const errorId = useId();

  if (!c) return <ScreenHeader title="" />;
  const dayLabel = week.find(([d]) => d === day)?.[1] ?? day;
  const when = new Date(`${day}T${time}`).toISOString();
  const summary = planSummary(when, place, locale);

  const write = async () => {
    setBusy(true);
    setFailed(null);
    try {
      const plan = `${kind}${place ? ` at ${place}` : ""}, ${dayLabel} at ${time}`;
      const result = await draftFor(c, "date", plan);
      if (result.text) {
        setText(result.text);
        setWritten(result.text);
      } else setFailed(draftErrorKey(result.error));
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    await storage.planDate(c.matchId, when, place);
    await storage.setDraft(c.matchId, text, c.messages.length, "date");
    await sendNow(c, text, written);
  };

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader title={t("plan.title", { name: c.name })} />

      <Section title={t("plan.who")}>
        <div className="flex items-center gap-3">
          <Avatar name={c.name} photo={c.photo} />
          <span className="min-w-0 flex-1 truncate text-sm font-medium">
            {c.name}
          </span>
          {c.date ? (
            <Pill tone={DATE_TONE[dateLabel(c.date)]}>
              {t(`date.${dateLabel(c.date)}`)}
            </Pill>
          ) : null}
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
                  ? "bg-peach text-on-tint border-primary"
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
            <Chip key={d} radio on={day === d} onClick={() => setDay(d)}>
              {label}
            </Chip>
          ))}
        </Chips>
        <Chips label={t("plan.time")}>
          {TIMES.map((h) => (
            <Chip key={h} radio on={time === h} onClick={() => setTime(h)}>
              {new Intl.DateTimeFormat(locale, { hour: "numeric" }).format(
                new Date(`2000-01-01T${h}`),
              )}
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

      <Section title={t("plan.summary")}>
        {summary ? (
          <Card className="bg-peach text-on-tint flex flex-col gap-1 border-transparent">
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

      {text ? (
        <Card className="flex flex-col gap-2">
          <label htmlFor={textId} className="text-sm font-medium">
            {t("plan.invitation")}
          </label>
          <textarea
            id={textId}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            dir="auto"
            className="border-input focus-visible:ring-ring/50 w-full resize-none rounded-lg border bg-transparent px-3 py-2 text-sm outline-none focus-visible:ring-[3px]"
          />
          <Button
            size="lg"
            className="h-11 w-full"
            disabled={!text.trim()}
            onClick={() => void send()}
          >
            <Icons.SendHorizontal className="rtl:rotate-180" />{" "}
            {t("chat.sendInvite")}
          </Button>
          <p className="text-muted-foreground text-xs">{t("chat.sendNote")}</p>
        </Card>
      ) : (
        <Button
          size="lg"
          className="h-11 w-full"
          disabled={busy}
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
      {failed ? (
        <p id={errorId} role="alert" className="text-destructive text-xs">
          {t(failed)}
        </p>
      ) : null}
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
        ? "bg-peach text-on-tint border-primary"
        : "bg-card text-foreground hover:border-primary/60",
    )}
  >
    {children}
  </button>
);
