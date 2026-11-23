/** What the user wants and how SWAY writes: shared by first run and Settings. */
import { useId, useState } from "react";

import { cn } from "@workspace/ui";
import { Badge } from "@workspace/ui-web/badge";
import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";
import { Input } from "@workspace/ui-web/input";
import { Slider } from "@workspace/ui-web/slider";
import { Switch } from "@workspace/ui-web/switch";
import { Textarea } from "@workspace/ui-web/textarea";

import { ASK_WAYS, askStats } from "~/modules/sway/lib/ask";
import {
  useConversations,
  useSettings,
  useT,
  useTinderPrefs,
} from "~/modules/sway/lib/hooks";
import { learnStyle } from "~/modules/sway/lib/learn";
import { storage } from "~/modules/sway/lib/storage";

import { Card, Segmented } from "./kit";
import { openTinderSettings } from "./shared";

import type { ReactNode } from "react";
import type { Preferences } from "~/modules/sway/lib/prefs";
import type { Settings } from "~/modules/sway/lib/storage";

const patch = (value: Partial<Settings>) => void storage.setSettings(value);

const INTENTS = ["serious", "casual", "open"] as const;

/** The goal: one tap, plus optional words. No counts, no deadlines. */
export const GoalPicker = () => {
  const { t } = useT();
  const { intent, goalNote } = useSettings();
  return (
    <div className="flex flex-col gap-3">
      <div
        role="radiogroup"
        aria-label={t("goal.title")}
        className="flex flex-col gap-2"
      >
        {INTENTS.map((v) => (
          <Choice
            key={v}
            on={intent === v}
            title={t(`intent.${v}`)}
            desc={t(`intent.${v}Desc`)}
            onPick={() => patch({ intent: v })}
          />
        ))}
      </div>
      <label className="flex flex-col gap-1.5">
        <span className="text-muted-foreground text-xs">{t("goal.note")}</span>
        {/* Keyed by the saved value: a change elsewhere resets the field. */}
        <Input
          key={goalNote}
          defaultValue={goalNote}
          maxLength={200}
          placeholder={t("goal.notePlaceholder")}
          onBlur={(e) => {
            const next = e.target.value.trim();
            if (next !== goalNote) patch({ goalNote: next });
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
        />
      </label>
    </div>
  );
};

/**
 * Who the user wants to meet: Tinder's own settings (imported) plus a few
 * lifestyle picks the auto-swipe checks. Never looks, body or ethnicity.
 */
export const WhoPicker = () => {
  const { t } = useT();
  const { prefs } = useSettings();
  const tinder = useTinderPrefs();
  const set = (next: Partial<Preferences>) =>
    patch({ prefs: { ...prefs, ...next } });

  return (
    <div className="flex flex-col gap-3">
      <Card className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 flex-col">
          <span className="text-muted-foreground text-xs">
            {t("who.tinder")}
          </span>
          <span className="truncate text-sm font-medium">
            {tinder
              ? [
                  tinder.showMe,
                  `${tinder.ageMin}–${tinder.ageMax}`,
                  `${tinder.distance} ${tinder.unit}`,
                ]
                  .filter(Boolean)
                  .join(" · ")
              : t("who.tinderNone")}
          </span>
        </span>
        <Button size="sm" variant="ghost" onClick={openTinderSettings}>
          <Icons.RefreshCw />{" "}
          {tinder ? t("settings.reimport") : t("who.import")}
        </Button>
      </Card>

      <Card className="flex flex-col gap-4">
        <AgeRange
          key={`${prefs.ageMin}-${prefs.ageMax}-${tinder?.ageMin}-${tinder?.ageMax}`}
          min={prefs.ageMin ?? tinder?.ageMin ?? 18}
          max={prefs.ageMax ?? tinder?.ageMax ?? 100}
          onCommit={(ageMin, ageMax) =>
            set({
              // Same as Tinder's range (or the full range) = no extra filter.
              ageMin: ageMin === (tinder?.ageMin ?? 18) ? undefined : ageMin,
              ageMax: ageMax === (tinder?.ageMax ?? 100) ? undefined : ageMax,
            })
          }
        />
        <Toggle
          id="same-goal"
          title={t("who.sameGoal")}
          desc={t("who.sameGoalDesc")}
          on={prefs.sameGoal}
          onChange={(sameGoal) => set({ sameGoal })}
        />
        <Row label={t("who.smoking")}>
          <Segmented
            className="w-48 shrink-0"
            label={t("who.smoking")}
            value={prefs.smoking}
            onChange={(smoking) => set({ smoking })}
            options={[
              ["any", t("who.any")],
              ["no", t("who.smokingNo")],
            ]}
          />
        </Row>
        <Row label={t("who.drinking")}>
          <Segmented
            className="w-48 shrink-0"
            label={t("who.drinking")}
            value={prefs.drinking}
            onChange={(drinking) => set({ drinking })}
            options={[
              ["any", t("who.any")],
              ["light", t("who.drinkingLight")],
            ]}
          />
        </Row>
        <Row label={t("who.kids")}>
          <Segmented
            className="w-48 shrink-0"
            label={t("who.kids")}
            value={prefs.kids}
            onChange={(kids) => set({ kids })}
            options={[
              ["any", t("who.any")],
              ["wants", t("who.kidsWants")],
              ["noKids", t("who.kidsNo")],
            ]}
          />
        </Row>
        <Toggle
          id="needs-bio"
          title={t("who.needsBio")}
          desc={t("who.needsBioDesc")}
          on={prefs.needsBio}
          onChange={(needsBio) => set({ needsBio })}
        />
        <Toggle
          id="verified-only"
          title={t("who.verifiedOnly")}
          desc={t("who.verifiedOnlyDesc")}
          on={prefs.verifiedOnly}
          onChange={(verifiedOnly) => set({ verifiedOnly })}
        />
        <Toggle
          id="active-only"
          title={t("who.activeOnly")}
          desc={t("who.activeOnlyDesc")}
          on={prefs.activeOnly}
          onChange={(activeOnly) => set({ activeOnly })}
        />
      </Card>
      <span className="text-muted-foreground flex items-start gap-2 text-xs">
        <Icons.ShieldCheck className="text-success size-4 shrink-0" />
        {t("who.fair")}
      </span>
    </div>
  );
};

/** Two-thumb age slider: moves locally, saves when let go. */
const AgeRange = ({
  min,
  max,
  onCommit,
}: {
  min: number;
  max: number;
  onCommit: (min: number, max: number) => void;
}) => {
  const { t } = useT();
  const id = useId();
  const [value, setValue] = useState([min, max]);
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between">
        <span id={id} className="text-sm">
          {t("who.age")}
        </span>
        <span className="text-muted-foreground text-sm tabular-nums">
          {value[0]}–{value[1]}
        </span>
      </div>
      <Slider
        aria-labelledby={id}
        min={18}
        max={100}
        minStepsBetweenValues={1}
        value={value}
        onValueChange={(v) => setValue(ages(v))}
        onValueCommitted={(v) => {
          const [low = 18, high = 100] = ages(v);
          onCommit(low, high);
        }}
      />
    </div>
  );
};

/** The slider's value as numbers (it reports a number or a list). */
const ages = (v: unknown): number[] =>
  (Array.isArray(v) ? v : [v]).filter(
    (n): n is number => typeof n === "number",
  );

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex items-center justify-between gap-3">
    <span className="text-sm">{label}</span>
    {children}
  </div>
);

const Toggle = ({
  id,
  title,
  desc,
  on,
  onChange,
}: {
  id: string;
  title: string;
  desc: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) => (
  <label
    htmlFor={id}
    className="flex min-h-10 items-center justify-between gap-3"
  >
    <span className="flex flex-col">
      <span className="text-sm">{title}</span>
      <span className="text-muted-foreground text-xs">{desc}</span>
    </span>
    <Switch id={id} checked={on} onCheckedChange={onChange} />
  </label>
);

const STYLES = [
  "mine",
  "confident",
  "friendly",
  "witty",
  "respectful",
] as const;

/** How SWAY writes. "mine" copies the user's own sent messages. */
export const StylePicker = () => {
  const { t } = useT();
  const { tone: saved } = useSettings();
  // Settings from older versions had other tones: show them as "mine".
  const tone = STYLES.includes(saved) ? saved : "mine";
  return (
    <div
      role="radiogroup"
      aria-label={t("style.title")}
      className="flex flex-col gap-2"
    >
      {STYLES.map((s) => (
        <Choice
          key={s}
          on={tone === s}
          title={t(`style.${s}`)}
          desc={s === "mine" ? t("style.mineDesc") : undefined}
          onPick={() => patch({ tone: s })}
        />
      ))}
    </div>
  );
};

/**
 * How the user likes to take a chat further (date, number, Snapchat,
 * Instagram), with how each went so far. Each chat still gets its own pick;
 * this is the starting point. Handles are optional, offered when asking.
 */
export const AskPicker = () => {
  const { t } = useT();
  const { askWay, handles } = useSettings();
  const conversations = useConversations();
  const stats = askStats(conversations);
  return (
    <div className="flex flex-col gap-3">
      <div
        role="radiogroup"
        aria-label={t("ask.title")}
        className="grid grid-cols-2 gap-2"
      >
        {ASK_WAYS.map((way) => (
          <Choice
            key={way}
            on={askWay === way}
            title={t(`ask.${way}`)}
            desc={
              stats[way].asked
                ? t("ask.stat", {
                    yes: stats[way].yes,
                    asked: stats[way].asked,
                  })
                : undefined
            }
            onPick={() => patch({ askWay: way })}
          />
        ))}
      </div>
      {(["snapchat", "instagram"] as const).map((app) => (
        <label key={app} className="flex flex-col gap-1.5">
          <span className="text-muted-foreground text-xs">
            {t(`ask.handle.${app}`)}
          </span>
          <Input
            key={handles[app]}
            defaultValue={handles[app]}
            maxLength={40}
            placeholder="@"
            autoComplete="off"
            onBlur={(e) => {
              const next = e.target.value.trim();
              if (next === handles[app]) return;
              // Merge into the saved handles, never a stale render's copy.
              void storage
                .getSettings()
                .then((s) => patch({ handles: { ...s.handles, [app]: next } }));
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
          />
        </label>
      ))}
    </div>
  );
};

/** One radio card: check dot, title, optional line. */
const Choice = ({
  on,
  title,
  desc,
  onPick,
}: {
  on: boolean;
  title: string;
  desc?: string;
  onPick: () => void;
}) => (
  <button
    type="button"
    role="radio"
    aria-checked={on}
    onClick={onPick}
    className={cn(
      "bg-card flex min-h-12 items-center gap-3 rounded-xl border px-3 py-2 text-start transition-colors",
      on && "border-primary bg-primary/10",
    )}
  >
    <span
      aria-hidden
      className={cn(
        "flex size-5 shrink-0 items-center justify-center rounded-full border-2",
        on
          ? "border-primary bg-primary text-primary-foreground"
          : "border-muted-foreground/50",
      )}
    >
      {on ? <Icons.Check className="size-3" /> : null}
    </span>
    <span className="flex flex-col">
      <span className="text-sm font-medium">{title}</span>
      {desc ? (
        <span className="text-muted-foreground text-xs">{desc}</span>
      ) : null}
    </span>
  </button>
);

/** One-tap common deal-breakers (matched as words in profiles and respected by drafts). */
const SUGGESTED = ["smoker", "married", "long distance", "no kids"];

/** Deal-breakers as removable chips; type one word, Enter adds it. */
export const Boundaries = () => {
  const { boundaries: value } = useSettings();
  const { t } = useT();
  const [draft, setDraft] = useState("");

  return (
    <div className="flex flex-col gap-2">
      {value.length ? (
        <div className="flex flex-wrap gap-1.5">
          {value.map((b) => (
            <Badge key={b} variant="secondary" className="gap-1 pe-1">
              {b}
              <button
                type="button"
                className="hover:text-destructive rounded-full"
                aria-label={`Remove ${b}`}
                onClick={() =>
                  patch({ boundaries: value.filter((x) => x !== b) })
                }
              >
                <Icons.X className="size-3" />
              </button>
            </Badge>
          ))}
        </div>
      ) : null}
      <div className="flex flex-wrap gap-1.5">
        {SUGGESTED.filter((b) => !value.includes(b)).map((b) => (
          <button
            key={b}
            type="button"
            className="text-muted-foreground hover:text-foreground hover:border-primary rounded-full border border-dashed px-2.5 py-0.5 text-xs"
            onClick={() => patch({ boundaries: [...value, b] })}
          >
            + {b}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const word = draft.trim();
          if (word && !value.includes(word))
            patch({ boundaries: [...value, word] });
          setDraft("");
        }}
      >
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={t("prefs.boundaryAdd")}
          aria-label={t("prefs.boundaries")}
          className="h-8"
        />
      </form>
    </div>
  );
};

/**
 * What SWAY learned about how the user writes (from every synced chat),
 * plus their own notes, which win over the learned style.
 */
export const StyleNotes = () => {
  const { t } = useT();
  const { styleNotes } = useSettings();
  const style = learnStyle(useConversations());
  const traits = style
    ? [
        t("style.learned.words", { count: style.avgWords }),
        t(
          style.emojiShare > 0.3
            ? "style.learned.emojiOften"
            : style.emojiShare > 0.08
              ? "style.learned.emojiSome"
              : "style.learned.emojiRare",
        ),
        style.lowercaseShare > 0.6 ? t("style.learned.lowercase") : "",
        style.laugh ? t("style.learned.laugh", { laugh: style.laugh }) : "",
        style.questionShare > 0.4 ? t("style.learned.questions") : "",
        ...style.words.slice(0, 3).map((w) => `“${w}”`),
      ].filter(Boolean)
    : [];

  return (
    <div className="flex flex-col gap-3">
      <span className="text-muted-foreground text-xs">
        {style
          ? t("style.learned.from", { count: style.sample })
          : t("style.learned.none")}
      </span>
      {traits.length ? (
        <div className="flex flex-wrap gap-1.5">
          {traits.map((trait) => (
            <Badge key={trait} variant="secondary">
              {trait}
            </Badge>
          ))}
        </div>
      ) : null}
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">{t("style.notes")}</span>
        <span className="text-muted-foreground text-xs">
          {t("style.notesDesc")}
        </span>
        {/* Keyed by the saved value: a change elsewhere resets the field. */}
        <Textarea
          key={styleNotes}
          defaultValue={styleNotes}
          maxLength={500}
          rows={3}
          placeholder={t("style.notesPlaceholder")}
          onBlur={(e) => {
            const next = e.target.value.trim();
            if (next !== styleNotes) patch({ styleNotes: next });
          }}
        />
      </label>
    </div>
  );
};
