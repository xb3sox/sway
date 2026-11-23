import { useState } from "react";

import { cn } from "@workspace/ui";
import { Badge } from "@workspace/ui-web/badge";
/** What the user wants and how SWAY writes: shared by first run and Settings. */
import { Icons } from "@workspace/ui-web/icons";
import { Input } from "@workspace/ui-web/input";

import { useSettings, useT } from "~/modules/sway/lib/hooks";
import { storage } from "~/modules/sway/lib/storage";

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
