import { useMemo, useState } from "react";

import { cn } from "@workspace/ui";
import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";
import { Input } from "@workspace/ui-web/input";

import {
  Card,
  FilterChips,
  RadioGroup,
  ScreenHeader,
  Section,
  Segmented,
} from "~/modules/sway/components/panel/kit";
import { draftFor } from "~/modules/sway/lib/ai";
import { useConversations, useT } from "~/modules/sway/lib/hooks";
import { aiErrorKey } from "~/modules/sway/lib/llm";
import { storage } from "~/modules/sway/lib/storage";

import { sendNow } from "./chat";

import type { AiErrorCode } from "~/modules/sway/lib/providers";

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
  /** The invitation as SWAY wrote it, to tell a sent-as-is from an edited one. */
  const [written, setWritten] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<{ code?: AiErrorCode } | null>(null);

  if (!c) return <ScreenHeader title="" />;
  const dayLabel = week.find(([d]) => d === day)?.[1] ?? day;
  const when = new Date(`${day}T${time}`).toISOString();

  const write = async () => {
    setBusy(true);
    setFailed(null);
    try {
      const plan = `${kind}${place ? ` at ${place}` : ""}, ${dayLabel} at ${time}`;
      const result = await draftFor(c, "date", plan);
      if (result.text) {
        setText(result.text);
        setWritten(result.text);
      } else setFailed({ code: result.error });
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
                "flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border text-xs font-medium transition-colors",
                kind === k
                  ? "border-primary bg-primary/10 text-primary"
                  : "bg-card text-muted-foreground hover:border-primary/50",
              )}
            >
              <Icon className="size-5" /> {t(`plan.${k}`)}
            </button>
          ))}
        </RadioGroup>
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
                className="text-muted-foreground hover:border-primary/60 hover:text-foreground inline-flex min-h-8 items-center rounded-full border border-dashed px-3 text-xs font-medium transition-colors"
              >
                <Icons.Sparkles className="me-1 inline size-3" />
                {idea}
              </button>
            ))}
          </div>
        ) : null}
      </Section>

      <Section title={t("plan.when")}>
        <FilterChips
          label={t("plan.when")}
          value={day}
          onChange={setDay}
          options={week.map(([d, label]) => ({ value: d, text: label }))}
        />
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
          <p className="text-muted-foreground text-xs">{t("chat.sendNote")}</p>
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
        <p className="text-destructive text-xs">{t(aiErrorKey(failed.code))}</p>
      ) : null}
    </div>
  );
};
