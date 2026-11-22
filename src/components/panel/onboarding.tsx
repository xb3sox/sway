import { ArrowRight, Check, Heart, Loader2 } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useProfile, useSettings, useT } from "@/lib/hooks";
import { storage } from "@/lib/storage";
import { cn } from "@/lib/utils";

import { AiSetup, GoalPicker, openTinderProfile } from "./shared";

const STEPS = ["welcome", "import", "goal", "ai"] as const;

/** First run: language → import from tinder → goal → AI. All taps, no typing. */
export const Onboarding = () => {
  const { t } = useT();
  const settings = useSettings();
  const profile = useProfile();
  const [step, setStep] = useState(0);
  const [waiting, setWaiting] = useState(false);
  const name = STEPS[step];
  const next = () =>
    step < STEPS.length - 1
      ? setStep(step + 1)
      : void storage.setSettings({ onboarded: true });

  return (
    <div className="flex min-h-screen flex-col gap-6 px-5 py-6">
      <div className="flex gap-1.5" aria-hidden>
        {STEPS.map((s, i) => (
          <span
            key={s}
            className={cn(
              "h-1 flex-1 rounded-full",
              i <= step ? "bg-primary" : "bg-muted",
            )}
          />
        ))}
      </div>

      {name === "welcome" ? (
        <section className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <div className="bg-primary/15 text-primary flex size-16 items-center justify-center rounded-2xl">
            <Heart className="size-8" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">SWAY</h1>
          <p className="text-muted-foreground text-sm">
            {t("onb.welcome")}
            <br />
            {t("onb.sub")}
          </p>
          <div className="flex gap-2">
            {(["en", "ar"] as const).map((l) => (
              <Button
                key={l}
                variant={settings.locale === l ? "default" : "outline"}
                className="w-24"
                onClick={() => void storage.setSettings({ locale: l })}
              >
                {l === "en" ? "English" : "العربية"}
              </Button>
            ))}
          </div>
        </section>
      ) : null}

      {name === "import" ? (
        <section className="flex flex-1 flex-col gap-4">
          <h2 className="text-lg font-semibold">{t("onb.import.title")}</h2>
          <p className="text-muted-foreground text-sm">
            {t("onb.import.desc")}
          </p>
          {profile ? (
            <div className="bg-accent/50 flex flex-col gap-2 rounded-xl p-3">
              <p className="flex items-center gap-1.5 text-sm font-medium">
                <Check className="size-4 text-emerald-500" /> {profile.name} ·{" "}
                {profile.lookingFor}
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
              size="lg"
              onClick={() => {
                openTinderProfile();
                setWaiting(true);
              }}
            >
              {waiting ? <Loader2 className="animate-spin" /> : null}
              {waiting ? t("onb.import.waiting") : t("onb.import.cta")}
            </Button>
          )}
        </section>
      ) : null}

      {name === "goal" ? (
        <section className="flex flex-1 flex-col gap-4">
          <h2 className="text-lg font-semibold">{t("onb.goal.title")}</h2>
          {profile?.lookingFor ? (
            <Badge variant="outline">{profile.lookingFor}</Badge>
          ) : null}
          <GoalPicker />
        </section>
      ) : null}

      {name === "ai" ? (
        <section className="flex flex-1 flex-col gap-4">
          <h2 className="text-lg font-semibold">{t("onb.ai.title")}</h2>
          <AiSetup autoTest />
        </section>
      ) : null}

      <Button
        className="self-end"
        variant={name === "import" && !profile ? "ghost" : "default"}
        onClick={next}
      >
        {step === 0
          ? t("onb.start")
          : name === "import" && !profile
            ? t("onb.skip")
            : step === STEPS.length - 1
              ? t("onb.finish")
              : t("onb.next")}
        <ArrowRight className="rtl:rotate-180" />
      </Button>
    </div>
  );
};
