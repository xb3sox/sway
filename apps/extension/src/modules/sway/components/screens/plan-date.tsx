import { useMemo, useState } from "react";

import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";
import { Input } from "@workspace/ui-web/input";

import {
  Card,
  ScreenHeader,
  Section,
  Segmented,
} from "~/modules/sway/components/panel/kit";
import { draftFor } from "~/modules/sway/lib/ai";
import { useConversations, useT } from "~/modules/sway/lib/hooks";
import { storage } from "~/modules/sway/lib/storage";

import { sendNow } from "./chat";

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
      d.toISOString().slice(0, 10),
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
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!c) return <ScreenHeader title="" />;
  const dayLabel = week.find(([d]) => d === day)?.[1] ?? day;
  const when = new Date(`${day}T${time}`).toISOString();

  const write = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const plan = `${kind}${place ? ` at ${place}` : ""}, ${dayLabel} at ${time}`;
      const result = await draftFor(c, "date", plan);
      if (result.text) setText(result.text);
      else setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    await storage.planDate(c.matchId, when, place);
    await storage.setDraft(c.matchId, text, c.messages.length, "date");
    await sendNow(c, text);
  };

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader title={t("plan.title", { name: c.name })} />

      <Section title={t("plan.what")}>
        <div className="grid grid-cols-3 gap-2">
          {KINDS.map(([k, Icon]) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
              className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border text-xs font-medium transition-colors ${
                kind === k
                  ? "border-primary bg-primary/15 text-primary"
                  : "bg-card text-muted-foreground"
              }`}
            >
              <Icon className="size-5" /> {t(`plan.${k}`)}
            </button>
          ))}
        </div>
      </Section>

      <Section title={t("plan.where")}>
        <div className="relative">
          <Icons.MapPin className="text-muted-foreground absolute start-3 top-1/2 size-4 -translate-y-1/2" />
          <Input
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            placeholder={t("plan.placeHint")}
            className="h-10 ps-9"
          />
        </div>
        {c.insight?.dateIdeas.length ? (
          <div className="flex flex-wrap gap-1.5">
            {c.insight.dateIdeas.slice(0, 3).map((idea) => (
              <button
                key={idea}
                type="button"
                onClick={() => setPlace(idea)}
                className="text-muted-foreground hover:border-primary rounded-full border border-dashed px-2.5 py-1 text-xs"
              >
                <Icons.Sparkles className="me-1 inline size-3" />
                {idea}
              </button>
            ))}
          </div>
        ) : null}
      </Section>

      <Section title={t("plan.when")}>
        <div className="flex [scrollbar-width:none] gap-1.5 overflow-x-auto">
          {week.map(([d, label]) => (
            <button
              key={d}
              type="button"
              aria-pressed={day === d}
              onClick={() => setDay(d)}
              className={`min-h-10 shrink-0 rounded-lg border px-3 text-xs font-medium whitespace-nowrap ${
                day === d
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card text-muted-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <Segmented
          label={t("plan.when")}
          value={time}
          onChange={setTime}
          options={TIMES.map((h) => [
            h,
            new Intl.DateTimeFormat(locale, { hour: "numeric" }).format(
              new Date(`2000-01-01T${h}`),
            ),
          ])}
        />
      </Section>

      {text ? (
        <Card className="border-primary/40 flex flex-col gap-2">
          <span className="text-primary text-xs font-medium">
            {t("plan.invitation")}
          </span>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            aria-label={t("plan.invitation")}
            className="border-input focus-visible:ring-ring/50 w-full resize-none rounded-lg border bg-transparent px-3 py-2 text-sm outline-none focus-visible:ring-[3px]"
          />
          <Button size="lg" disabled={!text.trim()} onClick={() => void send()}>
            <Icons.SendHorizontal className="rtl:rotate-180" />{" "}
            {t("chat.sendInvite")}
          </Button>
          <p className="text-muted-foreground text-[11px]">
            {t("chat.sendNote")}
          </p>
        </Card>
      ) : (
        <Button size="lg" disabled={busy} onClick={() => void write()}>
          {busy ? (
            <Icons.Loader2 className="animate-spin" />
          ) : (
            <Icons.Sparkles />
          )}
          {busy ? t("chat.writing") : t("plan.write")}
        </Button>
      )}
      {failed ? (
        <p className="text-destructive text-xs">{t("ai.none")}</p>
      ) : null}
    </div>
  );
};
