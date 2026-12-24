import { useEffect, useState } from "react";

import { cn } from "@workspace/ui";
import { Badge } from "@workspace/ui-web/badge";
import { Button } from "@workspace/ui-web/button";
import { Checkbox } from "@workspace/ui-web/checkbox";
import { Icons } from "@workspace/ui-web/icons";

import { CloudCopyNote } from "~/modules/yovlo/components/panel/account";
import { AiSetup } from "~/modules/yovlo/components/panel/ai-setup";
import { UsageConsent } from "~/modules/yovlo/components/panel/consent";
import { Disclosure } from "~/modules/yovlo/components/panel/disclosure";
import {
  Card,
  HIT,
  ModePicker,
  Segmented,
} from "~/modules/yovlo/components/panel/kit";
import {
  openAfterFirstRun,
  openChat,
  openTinderProfile,
} from "~/modules/yovlo/components/panel/shared";
import { useYovloFlags } from "~/modules/yovlo/lib/flags";
import {
  useProfile,
  useSetLocale,
  useSettings,
  useT,
  useTinderOpen,
} from "~/modules/yovlo/lib/hooks";
import { PLATFORM } from "~/modules/yovlo/lib/i18n";
import { storage } from "~/modules/yovlo/lib/storage";
import {
  ONBOARDING_STEPS as STEPS,
  YovloEvent,
  trackEvent,
} from "~/modules/yovlo/lib/telemetry";

/**
 * First run: 4 short steps, taps only. Goal, chat style and the optional
 * usage / Cloud switches start on their defaults (open to see, your own
 * voice, both off) and live in Settings.
 */
export const FirstRun = () => {
  const { t } = useT();
  const [step, setStep] = useState(0);
  const { adult: saved } = useSettings();
  const [adult, setAdult] = useState(false);
  const name = STEPS[step]!;
  const last = step === STEPS.length - 1;
  // 18+ only: the first step can't be passed without saying so.
  const blocked = step === 0 && !saved && !adult;

  // Funnel: each step shown (a fixed label only; sent with usage stats on).
  useEffect(() => {
    trackEvent(YovloEvent.ONBOARDING_STEP, { step: name });
  }, [name]);

  const next = () => {
    if (step === 0 && !saved) void storage.setSettings({ adult: true });
    if (!last) return setStep(step + 1);
    void storage.setSettings({ onboarded: true });
    trackEvent(YovloEvent.ONBOARDED);
    void openAfterFirstRun();
  };

  return (
    <div className="flex min-h-screen min-w-0 flex-col gap-5 px-5 pt-5 pb-5">
      <div className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 gap-1.5" aria-hidden>
          {STEPS.map((s, i) => (
            <span
              key={s}
              className={cn(
                "h-1.5 flex-1 rounded-full transition-colors",
                i < step
                  ? "bg-primary/60"
                  : i === step
                    ? "bg-primary"
                    : "bg-muted",
              )}
            />
          ))}
        </div>
        <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
          {t("onb.step", { n: step + 1, total: STEPS.length })}
        </span>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-4">
        {name === "welcome" ? (
          <>
            <Welcome adult={saved || adult} onAdult={setAdult} />
            {/* After Delete all data: a copy it couldn't delete yet. */}
            <CloudCopyNote />
          </>
        ) : null}
        {name === "disclosure" ? (
          <Disclosure onAccept={() => setStep(step + 1)} />
        ) : null}
        {name === "connect" ? <Connect /> : null}
        {name === "mode" ? (
          <>
            <Title title={t("onb.mode.title")} sub={t("onb.mode.sub")} />
            <ModePicker />
            {/* Optional, off by default: the only first-run place to share
                usage stats (the onboarding funnel needs it). */}
            <UsageConsent />
          </>
        ) : null}
      </div>

      {/* Why "Get started" is greyed out, next to it (not only a tooltip). */}
      {blocked ? (
        <p
          id="onb-blocked"
          className="text-muted-foreground -mb-2 flex items-center gap-1.5 text-xs"
        >
          <Icons.Info aria-hidden className="size-3.5 shrink-0" />
          {t("onb.adultNeeded")}
        </p>
      ) : null}
      <div
        className={cn(
          "bg-background sticky bottom-0 z-10 flex gap-2 py-3",
          name !== "disclosure" && "border-t",
        )}
      >
        {step > 0 ? (
          <Button
            variant="ghost"
            size="lg"
            className="h-auto min-h-11 shrink-0 whitespace-normal"
            onClick={() => setStep(step - 1)}
          >
            {t("common.back")}
          </Button>
        ) : null}
        {/* The disclosure needs its own Accept tap: no plain Next past it. */}
        {name === "disclosure" ? null : (
          <Button
            size="lg"
            className="h-auto min-h-11 min-w-0 flex-1 whitespace-normal"
            disabled={blocked}
            aria-describedby={blocked ? "onb-blocked" : undefined}
            onClick={next}
          >
            {step === 0
              ? t("onb.start")
              : last
                ? t("onb.finish")
                : t("onb.next")}
            {last ? (
              <Icons.Check />
            ) : (
              <Icons.ArrowRight className="rtl:rotate-180" />
            )}
          </Button>
        )}
      </div>
    </div>
  );
};

const Title = ({ title, sub }: { title: string; sub: string }) => (
  <div className="flex min-w-0 flex-col gap-1">
    <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
    <p className="text-muted-foreground text-sm">{sub}</p>
  </div>
);

const Welcome = ({
  adult,
  onAdult,
}: {
  adult: boolean;
  onAdult: (adult: boolean) => void;
}) => {
  const { t, locale } = useT();
  const setLocale = useSetLocale();
  const { region } = useYovloFlags();
  const promises = [
    [Icons.Lock, "onb.private", "onb.privateDesc"],
    [Icons.Hand, "onb.control", region ? "onb.controlDesc" : "onb.controlAsk"],
    [Icons.TriangleAlert, "onb.tinder", "onb.tinderDesc"],
  ] as const;

  return (
    <div className="flex flex-1 flex-col justify-center gap-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <Icons.LogoText className="h-14 w-32" aria-hidden />
        <h1 className="text-3xl font-bold tracking-tight rtl:tracking-normal">
          {t("onb.welcome")}
        </h1>
        <p className="text-muted-foreground text-sm">{t("onb.sub")}</p>
      </div>
      <ul className="flex flex-col gap-3">
        {promises.map(([Icon, title, desc]) => (
          <li key={title} className="flex items-start gap-3">
            <span
              aria-hidden
              className="bg-muted text-foreground flex size-9 shrink-0 items-center justify-center rounded-full"
            >
              <Icon className="size-4" />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="text-sm font-medium">{t(title)}</span>
              <span className="text-muted-foreground text-xs">{t(desc)}</span>
            </span>
          </li>
        ))}
      </ul>
      <Segmented
        label={t("settings.language")}
        value={locale}
        onChange={(l) => void setLocale(l)}
        options={[
          ["en", "English"],
          ["ar", "العربية"],
          ["es", "Español"],
        ]}
      />
      <label
        htmlFor="onb-adult"
        className="flex min-h-11 cursor-pointer items-center gap-3 text-sm"
      >
        <Checkbox
          id="onb-adult"
          className="shrink-0"
          checked={adult}
          onCheckedChange={(v) => onAdult(v)}
        />
        <span className="min-w-0 text-start">{t("onb.adult")}</span>
      </label>
    </div>
  );
};

/** Tinder open + profile imported (read-only, one tap). Both optional. */
const Connect = () => {
  const { t } = useT();
  const tinder = useTinderOpen();
  const profile = useProfile();
  const [waiting, setWaiting] = useState(false);
  const [stuck, setStuck] = useState(false);

  return (
    <>
      <Title title={t("onb.connect.title")} sub={t("onb.connect.sub")} />
      <Card className="flex items-center gap-3">
        <Icons.Flame className="text-primary size-5 shrink-0" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-sm font-medium">{PLATFORM}</span>
          <span className="text-muted-foreground text-xs">
            {tinder ? t("onb.connect.open") : t("onb.connect.closed")}
          </span>
        </span>
        {tinder ? (
          <Icons.Check
            className="text-success size-5 shrink-0"
            aria-label={t("onb.connect.open")}
          />
        ) : (
          <Button
            size="sm"
            variant="outline"
            className={cn(HIT, "h-auto min-h-8 shrink-0 whitespace-normal")}
            onClick={() => openChat()}
          >
            <Icons.ExternalLink /> {t("common.openTinder")}
          </Button>
        )}
      </Card>
      <Card className="flex flex-col gap-2">
        <span className="text-sm font-medium">{t("onb.import.title")}</span>
        <span className="text-muted-foreground text-xs">
          {t("onb.import.desc")}
        </span>
        {profile ? (
          <div className="flex flex-col gap-2">
            <p className="flex items-center gap-1.5 text-sm break-words">
              <Icons.Check className="text-success size-4 shrink-0" />{" "}
              {profile.name}
              {profile.lookingFor ? ` · ${profile.lookingFor}` : ""}
            </p>
            <div className="flex flex-wrap gap-1">
              {profile.interests.map((i) => (
                <Badge key={i} variant="secondary">
                  {i}
                </Badge>
              ))}
            </div>
          </div>
        ) : (
          <Button
            variant="secondary"
            className={cn(HIT, "h-auto min-h-9 whitespace-normal")}
            onClick={() => {
              openTinderProfile();
              setWaiting(true);
              setStuck(false);
              // Never wait forever: Tinder closed or the page didn't load.
              setTimeout(() => {
                setWaiting(false);
                setStuck(true);
              }, 20_000);
            }}
          >
            {waiting ? <Icons.Loader2 className="animate-spin" /> : null}
            {waiting ? t("onb.import.waiting") : t("onb.import.cta")}
          </Button>
        )}
        {stuck && !profile ? (
          <span className="text-muted-foreground text-xs">
            {t("onb.import.stuck")}
          </span>
        ) : null}
      </Card>
      <Card className="flex flex-col gap-2">
        <span className="text-sm font-medium">{t("settings.ai.title")}</span>
        <AiSetup autoTest />
      </Card>
    </>
  );
};
