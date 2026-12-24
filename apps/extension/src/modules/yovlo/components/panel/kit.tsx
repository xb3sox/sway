import {
  Fragment,
  createContext,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { intlLocale } from "@workspace/shared/utils";
import { cn } from "@workspace/ui";
import { Button } from "@workspace/ui-web/button";
import { Checkbox } from "@workspace/ui-web/checkbox";
/** Small shared pieces every screen uses: navigation, avatar, rows, pickers. */
import { Icons } from "@workspace/ui-web/icons";
import { Switch } from "@workspace/ui-web/switch";

import { DATE_TONE, dateLabel } from "~/modules/yovlo/lib/dates-view";
import { useYovloFlags } from "~/modules/yovlo/lib/flags";
import { useSettings, useT } from "~/modules/yovlo/lib/hooks";
import { MODES, modeOf, storage } from "~/modules/yovlo/lib/storage";
import {
  YovloEvent,
  trackEvent,
  trackModeChange,
} from "~/modules/yovlo/lib/telemetry";

import { ModeDemo } from "./mode-demo";

import type { KeyboardEvent, ReactNode } from "react";
import type { TranslationKey } from "~/modules/yovlo/lib/i18n";
import type { Outbox } from "~/modules/yovlo/lib/storage";
import type { Conversation, Mode } from "~/modules/yovlo/lib/storage";

// ── Navigation: a tab plus at most one detail screen on top. ──────────────

export type Tab = "today" | "matches" | "chats" | "dates" | "insights";
export type Detail =
  /** `write`: the tap already asked for a reply, so start on it. */
  | { screen: "chat"; matchId: string; write?: boolean }
  /** `retry`: an invitation that wasn't sent, to edit and send again. */
  | { screen: "plan"; matchId: string; retry?: Outbox }
  | { screen: "settings"; tab?: "goal" | "me" | "safety" | "app" };

export interface Nav {
  tab: Tab;
  detail: Detail | null;
  go: (tab: Tab) => void;
  open: (detail: Detail) => void;
  back: () => void;
}

/**
 * A 44 px tap area for a control that should keep its smaller look: an
 * invisible layer, centred on the control, that only grows the short side.
 */
export const HIT =
  "relative after:absolute after:inset-[min(0px,calc((100%_-_2.75rem)/2))]";

export const NavContext = createContext<Nav | null>(null);
export const useNav = () => useContext(NavContext)!;

/** Detail screen header: back + title (+ optional right side). */
export const ScreenHeader = ({
  title,
  right,
}: {
  title: ReactNode;
  right?: ReactNode;
}) => {
  const { t } = useT();
  const { back } = useNav();
  return (
    <div className="flex items-center gap-2 pb-3">
      <Button
        size="icon"
        variant="ghost"
        className="size-11 shrink-0"
        onClick={back}
        aria-label={t("common.back")}
      >
        <Icons.ArrowLeft className="rtl:rotate-180" />
      </Button>
      <h1 className="min-w-0 flex-1 truncate text-lg font-semibold">{title}</h1>
      {right}
    </div>
  );
};

// ── Display bits. ───────────────────────────────────────────────────────

/** Profile photo when tinder gave one, else the initial; scams get a shield. */
export const Avatar = ({
  name,
  photo,
  flagged,
  className,
}: {
  name: string;
  photo?: string;
  flagged?: boolean;
  className?: string;
}) => {
  const [broken, setBroken] = useState(false);
  return (
    <span
      aria-hidden
      className={cn(
        "relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full text-sm font-semibold",
        flagged
          ? "bg-destructive/15 dark:bg-destructive/10 text-destructive"
          : "bg-theirs text-theirs-foreground",
        className,
      )}
    >
      {photo && !broken ? (
        <img
          src={photo}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
          className="size-full object-cover"
        />
      ) : flagged ? (
        <Icons.ShieldAlert className="size-4" />
      ) : (
        name.slice(0, 1)
      )}
      {flagged && photo && !broken ? (
        <Icons.ShieldAlert className="bg-destructive text-destructive-foreground absolute -end-0.5 -bottom-0.5 size-4 rounded-full p-0.5" />
      ) : null}
    </span>
  );
};

export const Section = ({
  title,
  description,
  action,
  children,
  className,
}: {
  title?: ReactNode;
  /** One muted line under the title: what this group is for. */
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) => (
  <section className={cn("flex flex-col gap-2", className)}>
    {title ? (
      <div className="flex items-center justify-between">
        <h2 className="text-muted-foreground text-xs font-medium">{title}</h2>
        {action}
      </div>
    ) : null}
    {description ? (
      <p className="text-muted-foreground text-xs">{description}</p>
    ) : null}
    {children}
  </section>
);

/**
 * A setting: label (+ one line of help) and its control. The control wraps
 * under the label when there's no room (narrow panel, longer Arabic text).
 */
export const SettingRow = ({
  label,
  desc,
  isHidden = false,
  children,
}: {
  label: ReactNode;
  desc?: ReactNode;
  isHidden?: boolean;
  children: ReactNode;
}) => (
  <div
    className={cn(
      "flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-2",
      isHidden && "hidden",
    )}
  >
    <span className="flex min-w-40 flex-1 flex-col">
      <span className="text-sm font-medium">{label}</span>
      {desc ? (
        <span className="text-muted-foreground text-xs">{desc}</span>
      ) : null}
    </span>
    {children}
  </div>
);

/** An on/off setting: the whole row toggles it. */
export const SwitchRow = ({
  id,
  label,
  desc,
  checked,
  disabled,
  onCheckedChange,
}: {
  id: string;
  label: ReactNode;
  desc?: ReactNode;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (on: boolean) => void;
}) => (
  <label
    htmlFor={id}
    className={cn(
      "flex min-h-11 items-center justify-between gap-3",
      disabled ? "opacity-60" : "cursor-pointer",
    )}
  >
    <span className="flex min-w-0 flex-col">
      <span className="text-sm font-medium">{label}</span>
      {desc ? (
        <span className="text-muted-foreground text-xs">{desc}</span>
      ) : null}
    </span>
    <Switch
      id={id}
      checked={checked}
      disabled={disabled}
      onCheckedChange={onCheckedChange}
    />
  </label>
);

export const Card = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div className={cn("bg-card rounded-2xl border p-4", className)} {...props} />
);

/** Never a blank screen: one line and (optionally) one way forward. */
export const EmptyState = ({
  icon,
  text,
  action,
}: {
  icon: ReactNode;
  text: string;
  action?: ReactNode;
}) => (
  <div className="text-muted-foreground flex flex-col items-center gap-3 rounded-xl border border-dashed px-4 py-8 text-center text-sm">
    <span className="text-primary [&>svg]:size-6">{icon}</span>
    {text}
    {action}
  </div>
);

/** A tappable row: avatar, title, subtitle, right side, chevron. No box: see `ROWS`. */
export const Row = ({
  name,
  photo,
  title,
  subtitle,
  draft,
  right,
  flagged,
  onClick,
  tabIndex,
  onFocus,
  className,
  matchId,
}: {
  name: string;
  photo?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Your words, not sent yet: shown on peach in place of the subtitle. */
  draft?: string;
  right?: ReactNode;
  flagged?: boolean;
  onClick: () => void;
  /** For a list with one tab stop (arrow keys move inside it). */
  tabIndex?: 0 | -1;
  onFocus?: () => void;
  className?: string;
  /** Lets Back return the keyboard focus to this row. */
  matchId?: string;
}) => (
  <button
    type="button"
    data-match={matchId}
    data-flagged={flagged || undefined}
    onClick={onClick}
    tabIndex={tabIndex}
    onFocus={onFocus}
    className={cn(
      "yovlo-press hover:bg-accent/60 flex min-h-16 w-full items-center gap-3 rounded-2xl border border-transparent px-2 py-2 text-start",
      flagged && "border-destructive/40",
      className,
    )}
  >
    <Avatar name={name} photo={photo} flagged={flagged} />
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="truncate text-sm font-medium">{title}</span>
      {draft ? (
        <DraftLine text={draft} />
      ) : subtitle ? (
        // Its own direction, so a long message is cut at its end, not its start.
        <span
          dir="auto"
          className={cn(
            "truncate text-left text-xs [[dir=rtl]_&]:text-right",
            flagged ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {subtitle}
        </span>
      ) : null}
    </span>
    {right}
    <Icons.ChevronRight className="text-muted-foreground size-4 shrink-0 rtl:rotate-180" />
  </button>
);

/**
 * The list around `Row`s (each in an `li`): a thin line between two people. A
 * possible scam has its own red outline instead, with space under it.
 */
export const ROWS =
  "flex flex-col [&>li+li]:border-t [&>li:has([data-flagged])]:border-transparent [&>li:has([data-flagged])]:pb-2 [&>li:has([data-flagged])+li]:border-transparent";

/** The first words of a reply that is not sent, on one line. */
export const DraftLine = ({
  text,
  label,
}: {
  text: string;
  /** Says it is not sent, where nothing around it does. */
  label?: string;
}) => (
  <span className="bg-draft text-draft-foreground max-w-full self-start rounded-xl rounded-ee-[4px] px-2.5 py-0.5 text-xs">
    {label ? (
      <span className="flex items-center gap-1 font-semibold">
        <Icons.Pencil aria-hidden className="size-3 shrink-0" />
        {label}
      </span>
    ) : null}
    {/* Its own direction, so it is cut at its end; the shape is the panel's. */}
    <span dir="auto" className="block truncate">
      {text}
    </span>
  </span>
);

/** Small status pill. */
export const Pill = ({
  children,
  tone = "muted",
  wraps,
}: {
  children: ReactNode;
  /** Two lines instead of a cut label where there is no room for one. */
  wraps?: boolean;
  tone?: "muted" | "primary" | "draft" | "success" | "danger";
}) => (
  <span
    className={cn(
      "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium [&>svg]:size-3 [&>svg]:shrink-0",
      wraps && "max-w-full whitespace-normal",
      {
        muted: "bg-muted text-muted-foreground",
        primary: "bg-muted text-foreground",
        // Yours, and not sent or not confirmed yet.
        draft: "bg-draft text-draft-foreground",
        success: "bg-success text-success-foreground",
        danger: "bg-destructive/15 dark:bg-destructive/10 text-destructive",
      }[tone],
    )}
  >
    {children}
  </span>
);

/** Where a date stands: green with a check once confirmed, else peach with a clock. */
export const DatePill = ({
  date,
}: {
  date: NonNullable<Conversation["date"]>;
}) => {
  const { t } = useT();
  const label = dateLabel(date);
  return (
    <Pill tone={DATE_TONE[label]} wraps>
      {label === "confirmed" ? <Icons.Check /> : <Icons.Clock />}{" "}
      {t(`date.${label}`)}
    </Pill>
  );
};

/** One-of-n pills (filters, small choices). Hidden counts of 0 are the caller's call. */
/**
 * Filter chips that wrap to a new line instead of scrolling, so no filter
 * is ever pushed out of sight. A "danger" chip (scams) reads red.
 */
export const FilterChips = <V extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: V;
  options: Array<{ value: V; text: ReactNode; danger?: boolean }>;
  onChange: (v: V) => void;
  label: string;
}) => (
  // Rows sit 14 px apart, so the 44 px tap areas of two rows never overlap.
  <RadioGroup label={label} className="flex flex-wrap gap-x-1.5 gap-y-3.5">
    {options.map((o) => {
      const on = value === o.value;
      return (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={on}
          onClick={() => onChange(o.value)}
          className={cn(
            HIT,
            "flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors [&>svg]:size-3.5",
            on
              ? o.danger
                ? "border-destructive bg-destructive text-destructive-foreground"
                : "border-primary bg-primary text-primary-foreground"
              : o.danger
                ? "border-destructive/40 text-destructive hover:bg-destructive/10"
                : "text-muted-foreground hover:text-foreground hover:border-primary/60",
          )}
        >
          {o.text}
        </button>
      );
    })}
  </RadioGroup>
);

export const Segmented = <V extends string>({
  value,
  options,
  onChange,
  label,
  className,
}: {
  value: V;
  options: Array<[V, ReactNode]>;
  onChange: (v: V) => void;
  label: string;
  className?: string;
}) => (
  <RadioGroup
    label={label}
    className={cn(
      "bg-muted flex [scrollbar-width:none] gap-1 overflow-x-auto rounded-xl p-1",
      className,
    )}
  >
    {options.map(([v, text]) => (
      <button
        key={v}
        type="button"
        role="radio"
        aria-checked={value === v}
        onClick={() => onChange(v)}
        className={cn(
          // 36 px pill + the track's 4 px padding (covered by the tap area) = 44.
          HIT,
          "flex min-h-11 flex-1 shrink-0 items-center justify-center gap-1 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap transition-colors [&>svg]:size-3.5",
          // Calm selected state: the screen's one main button stays the
          // only filled primary (one primary action per screen).
          value === v
            ? "bg-background text-foreground font-semibold shadow-sm"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        {text}
      </button>
    ))}
  </RadioGroup>
);

const radiosIn = (group: HTMLElement | null) =>
  [...(group?.querySelectorAll<HTMLElement>('[role="radio"]') ?? [])].filter(
    (r) => !r.hasAttribute("disabled"),
  );

/**
 * A radio group the keyboard can use: Tab lands on the picked option only,
 * arrows (reading direction aware), Home and End move and pick.
 */
export const RadioGroup = ({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) => {
  const ref = useRef<HTMLDivElement>(null);

  // Roving tab stop: re-done after every render (the pick may have moved).
  useLayoutEffect(() => {
    const radios = radiosIn(ref.current);
    const active =
      radios.find((r) => r.getAttribute("aria-checked") === "true") ??
      radios[0];
    for (const r of radios) r.tabIndex = r === active ? 0 : -1;
  });

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const radios = radiosIn(ref.current);
    const at = radios.findIndex((r) => r === document.activeElement);
    if (at < 0) return;
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const step: Record<string, number> = {
      ArrowDown: 1,
      ArrowUp: -1,
      ArrowRight: rtl ? -1 : 1,
      ArrowLeft: rtl ? 1 : -1,
    };
    const next =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? radios.length - 1
          : e.key in step
            ? (at + step[e.key]! + radios.length) % radios.length
            : -1;
    const target = radios[next];
    if (!target) return;
    e.preventDefault();
    target.focus();
    target.click();
  };

  return (
    <div
      ref={ref}
      role="radiogroup"
      aria-label={label}
      // Not a tab stop (its picked radio is); focusable only by script.
      tabIndex={-1}
      className={cn("outline-none", className)}
      onKeyDown={onKeyDown}
    >
      {children}
    </div>
  );
};

/** Inline "are you sure" for risky taps — no modal. */
export const ConfirmInline = ({
  text,
  confirm,
  onConfirm,
  onCancel,
}: {
  text: string;
  confirm: string;
  onConfirm: () => void;
  onCancel: () => void;
}) => {
  const { t } = useT();
  return (
    <div
      role="alert"
      className="bg-destructive/10 flex flex-wrap items-center justify-end gap-2 rounded-xl px-3 py-2"
    >
      <span className="text-destructive flex min-w-40 flex-1 items-center gap-1.5 text-xs">
        <Icons.TriangleAlert className="size-3.5 shrink-0" /> {text}
      </span>
      <div className="flex shrink-0 gap-3">
        <Button
          size="icon"
          variant="ghost"
          className={cn(HIT, "size-8")}
          onClick={onCancel}
          aria-label={t("common.cancel")}
        >
          <Icons.X />
        </Button>
        <Button
          size="sm"
          variant="destructive"
          className={HIT}
          onClick={onConfirm}
        >
          {confirm}
        </Button>
      </div>
    </div>
  );
};

/**
 * The one choice card used everywhere (goal, mode, ask way): optional icon,
 * title, a short line, and the radio mark at the end.
 */
export const ChoiceCard = ({
  on,
  title,
  desc,
  icon,
  badge,
  onPick,
  onPreview,
}: {
  on: boolean;
  title: string;
  desc?: string;
  icon?: ReactNode;
  badge?: ReactNode;
  onPick: () => void;
  /** Hover or keyboard focus: true on enter, false on leave. */
  onPreview?: (on: boolean) => void;
}) => (
  <button
    type="button"
    role="radio"
    aria-checked={on}
    onClick={onPick}
    onMouseEnter={() => onPreview?.(true)}
    onMouseLeave={() => onPreview?.(false)}
    onFocus={() => onPreview?.(true)}
    onBlur={() => onPreview?.(false)}
    className={cn(
      "bg-card hover:border-primary/50 flex min-h-14 w-full items-center gap-3 rounded-xl border p-3 text-start transition-colors",
      on && "border-primary bg-primary text-primary-foreground",
    )}
  >
    {icon ? (
      <span
        aria-hidden
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors",
          on
            ? "bg-primary-foreground text-primary"
            : "bg-muted text-muted-foreground",
        )}
      >
        {icon}
      </span>
    ) : null}
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
        {title}
        {badge}
      </span>
      {desc ? (
        <span className={cn("text-xs", !on && "text-muted-foreground")}>
          {desc}
        </span>
      ) : null}
    </span>
    <span
      aria-hidden
      className={cn(
        "flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
        on
          ? "border-primary-foreground bg-primary-foreground text-primary"
          : "border-muted-foreground/40",
      )}
    >
      {on ? <Icons.Check className="size-3" /> : null}
    </span>
  </button>
);

// ── Mode picker: Copilot / Autopilot (presets of actions). ──────────────

export const MODE_ICONS = {
  autopilot: Icons.Bot,
  copilot: Icons.Zap,
} as const;
const MODE_ORDER: Mode[] = ["copilot", "autopilot"];

/** Saves a mode preset and records the switch (mode names only). */
const apply = (m: Mode, from: Mode | "custom", riskAccepted?: true) => {
  // Only the confirm (which shows the risk tick) records acceptance.
  void storage.setSettings({
    actions: MODES[m],
    ...(riskAccepted && { riskAccepted }),
  });
  trackEvent(YovloEvent.MODE_CHANGED, { mode: m });
  trackModeChange(from, m);
};

/** Big cards with an example (first run, settings) or a compact strip (Today). */
export const ModePicker = ({ compact = false }: { compact?: boolean }) => {
  const { t } = useT();
  const { actions } = useSettings();
  const { automation, region } = useYovloFlags();
  const current = modeOf(actions);
  const [confirm, setConfirm] = useState(false);
  // Hover or focus a mode to watch it; otherwise the one being chosen.
  const [peek, setPeek] = useState<Mode | null>(null);
  const demo: Mode =
    peek ??
    (confirm ? "autopilot" : current === "custom" ? "copilot" : current);
  const modes = automation
    ? MODE_ORDER
    : MODE_ORDER.filter((m) => m !== "autopilot");

  const turnOn = () => {
    setConfirm(false);
    apply("autopilot", current, true);
  };

  const pick = (m: Mode) => {
    if (m === "autopilot" && current !== "autopilot") return setConfirm(true);
    setConfirm(false);
    apply(m, current);
  };

  return (
    <div className="flex flex-col gap-2">
      <RadioGroup
        label={t("mode.label")}
        className={cn(
          compact
            ? cn(
                "bg-muted grid gap-1 rounded-xl p-1",
                modes.length === 2 ? "grid-cols-2" : "grid-cols-1",
              )
            : "flex flex-col gap-2",
        )}
      >
        {modes.map((m) => {
          const Icon = MODE_ICONS[m];
          const on = current === m;
          return compact ? (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => pick(m)}
              className={cn(
                "flex flex-col items-center gap-0.5 rounded-lg px-1 py-2 text-center text-xs transition-colors",
                on
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span className="font-medium">{t(`mode.${m}`)}</span>
            </button>
          ) : (
            <Fragment key={m}>
              <ChoiceCard
                on={on}
                icon={<Icon className="size-4" />}
                title={t(`mode.${m}`)}
                desc={t(`mode.${m}Desc`)}
                badge={
                  m === "copilot" ? (
                    <Pill tone="primary">{t("mode.recommended")}</Pill>
                  ) : null
                }
                onPick={() => pick(m)}
                onPreview={(over) => setPeek(over ? m : null)}
              />
              {m === "autopilot" && confirm ? (
                <AutopilotConfirm
                  onCancel={() => setConfirm(false)}
                  onConfirm={turnOn}
                />
              ) : null}
            </Fragment>
          );
        })}
      </RadioGroup>
      {region ? null : (
        <p className="text-muted-foreground text-xs">{t("mode.region")}</p>
      )}
      {compact && confirm ? (
        <AutopilotConfirm
          onCancel={() => setConfirm(false)}
          onConfirm={turnOn}
        />
      ) : null}
      {/* Seeing it beats reading it: the mode, played as a tiny chat. */}
      {compact ? null : <ModeDemo key={demo} mode={demo} />}
      {current === "custom" && !confirm ? (
        <p className="text-muted-foreground text-xs">{t("mode.custom")}</p>
      ) : null}
    </div>
  );
};

/** One calm step before Autopilot: what it does, then a clear yes or not now. */
const AutopilotConfirm = ({
  onConfirm,
  onCancel,
}: {
  onConfirm: () => void;
  onCancel: () => void;
}) => {
  const { t } = useT();
  return (
    <AutoConfirm
      label={t("mode.autopilot")}
      warn={t("mode.autopilotWarn")}
      cta={
        <>
          <Icons.Bot /> {t("mode.autopilotOn")}
        </>
      }
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
};

/**
 * Turning on automation: what it does, then a clear yes or not now. Until the
 * user has accepted it once, "yes" also needs the Tinder risk checkbox.
 */
export const AutoConfirm = ({
  label,
  warn,
  cta,
  onConfirm,
  onCancel,
}: {
  label: string;
  warn: string;
  cta: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}) => {
  const { t } = useT();
  const { riskAccepted } = useSettings();
  const [ack, setAck] = useState(false);
  const id = useId();
  return (
    <div
      role="group"
      aria-label={label}
      className="bg-muted/50 animate-in fade-in-0 slide-in-from-top-1 flex flex-col gap-3 rounded-xl border p-3 duration-200"
    >
      <p className="text-muted-foreground flex gap-2 text-xs leading-relaxed">
        <Icons.Info className="text-primary mt-px size-4 shrink-0" />
        {warn}
      </p>
      {riskAccepted ? null : (
        <label
          htmlFor={id}
          className="flex min-h-11 cursor-pointer items-start gap-2 text-xs leading-relaxed"
        >
          <Checkbox
            id={id}
            className="mt-px"
            checked={ack}
            onCheckedChange={(v) => setAck(v)}
          />
          {t("mode.riskAck")}
        </label>
      )}
      <div className="flex gap-2">
        <Button
          className="h-11 flex-1"
          disabled={!riskAccepted && !ack}
          onClick={onConfirm}
        >
          {cta}
        </Button>
        <Button variant="ghost" className="h-11" onClick={onCancel}>
          {t("mode.notNow")}
        </Button>
      </div>
    </div>
  );
};

// ── Time. ───────────────────────────────────────────────────────────────

/** "now", "5m ago", "3h ago", "2d ago" — short, in the panel's language. */
export const ago = (at: number, locale: string, now = Date.now()) => {
  const rtf = new Intl.RelativeTimeFormat(intlLocale(locale), {
    numeric: "auto",
    style: "narrow",
  });
  const m = Math.round((now - at) / 60_000);
  if (m < 1) return rtf.format(0, "second");
  if (m < 60) return rtf.format(-m, "minute");
  if (m < 60 * 24) return rtf.format(-Math.round(m / 60), "hour");
  return rtf.format(-Math.round(m / 1440), "day");
};

/** Last message line for a row ("You: …" for the user's own). */
export const lastLine = (c: Conversation, you: string) => {
  const last = c.messages.at(-1) ?? c.preview;
  return last ? `${last.role === "me" ? `${you} ` : ""}${last.content}` : "";
};

export const flagText = (c: Conversation, t: (key: TranslationKey) => string) =>
  (c.flags ?? []).map((f) => t(`flag.${f}` as TranslationKey)).join(" · ");
