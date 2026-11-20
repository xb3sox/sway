"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { useTranslation } from "@workspace/i18n";
import { cn } from "@workspace/ui";
import { Button } from "@workspace/ui-web/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui-web/card";
import { Icons } from "@workspace/ui-web/icons";
import { Textarea } from "@workspace/ui-web/textarea";
import { toast } from "@workspace/ui-web/toast";

import { invalidateSway, swayMutations } from "../lib/api";
import { useSwayShell } from "../shell";

type Goal = "long_term" | "casual" | "exploring" | "marriage";
type Seeking = "women" | "men" | "everyone";

const GOALS: Array<{
  id: Goal;
  key:
    | "onboarding.goalLongTerm"
    | "onboarding.goalCasual"
    | "onboarding.goalExploring"
    | "onboarding.goalMarriage";
}> = [
  { id: "long_term", key: "onboarding.goalLongTerm" },
  { id: "casual", key: "onboarding.goalCasual" },
  { id: "exploring", key: "onboarding.goalExploring" },
  { id: "marriage", key: "onboarding.goalMarriage" },
];
const SEEKING: Seeking[] = ["women", "men", "everyone"];
const TONES = ["warm", "playful", "direct", "thoughtful"] as const;
const TONE_LABELS = {
  warm: "onboarding.voiceWarm",
  playful: "onboarding.voicePlayful",
  direct: "onboarding.voiceDirect",
  thoughtful: "onboarding.voiceThoughtful",
} as const;
const FORMALITIES = ["casual", "balanced", "polished"] as const;
const FORMALITY_LABELS = {
  casual: "onboarding.formalityCasual",
  balanced: "onboarding.formalityBalanced",
  polished: "onboarding.formalityPolished",
} as const;
// Labels live in the settings group — the same vocabulary the badges show.
const HUMORS = ["light", "dry", "goofy"] as const;
const HUMOR_LABELS = {
  light: "settings.humorLight",
  dry: "settings.humorDry",
  goofy: "settings.humorGoofy",
} as const;
const EMOJIS = ["never", "occasional", "often"] as const;
const EMOJI_LABELS = {
  never: "settings.emojiNever",
  occasional: "settings.emojiOccasional",
  often: "settings.emojiOften",
} as const;
const AUTOMATION = ["ask", "auto", "off"] as const;
const AUTOMATION_LABELS = {
  ask: "onboarding.automationAsk",
  auto: "onboarding.automationAuto",
  off: "onboarding.automationOff",
} as const;
const AUTOMATION_DESCRIPTIONS = {
  ask: "onboarding.automationAskDescription",
  auto: "onboarding.automationAutoDescription",
  off: "onboarding.automationOffDescription",
} as const;
const WHY_BY_STEP = [
  "onboarding.why.goal",
  "onboarding.why.seeking",
  "onboarding.why.languages",
  "onboarding.why.voice",
  "onboarding.why.automation",
] as const;

const SEEKING_LABELS = {
  women: "onboarding.seekingWomen",
  men: "onboarding.seekingMen",
  everyone: "onboarding.seekingEveryone",
} as const;

interface ChoiceCardProps {
  readonly label: string;
  readonly description?: string;
  readonly selected: boolean;
  readonly onSelect: () => void;
}

const ChoiceCard = ({
  label,
  description,
  selected,
  onSelect,
}: ChoiceCardProps) => (
  <button
    type="button"
    onClick={onSelect}
    aria-pressed={selected}
    className={cn(
      "flex flex-col gap-1 rounded-xl border p-4 text-start transition-colors",
      selected
        ? "border-primary bg-accent/60 ring-primary/30 ring-2"
        : "hover:bg-accent/40",
    )}
  >
    <span className="font-medium">{label}</span>
    {description ? (
      <span className="text-muted-foreground text-xs">{description}</span>
    ) : null}
  </button>
);

export const OnboardingScreen = ({
  /** Shells without an exit route (extension side panel) omit it; the skip
   * button is then hidden on the first step. */
  onExit,
}: {
  readonly onExit?: () => void;
}) => {
  const { t } = useTranslation("sway");
  const { navigate } = useSwayShell();
  const queryClient = useQueryClient();

  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState<Goal>("long_term");
  const [seeking, setSeeking] = useState<Seeking>("everyone");
  const [tone, setTone] = useState<(typeof TONES)[number]>("warm");
  const [formality, setFormality] =
    useState<(typeof FORMALITIES)[number]>("casual");
  const [humor, setHumor] = useState<(typeof HUMORS)[number]>("light");
  const [emojiUse, setEmojiUse] =
    useState<(typeof EMOJIS)[number]>("occasional");
  const [languages, setLanguages] = useState<string[]>(["en"]);
  const [boundaries, setBoundaries] = useState("");
  const [mode, setMode] = useState<(typeof AUTOMATION)[number]>("ask");

  const complete = useMutation({
    ...swayMutations.onboarding.complete,
    onSuccess: () => {
      invalidateSway(queryClient);
      navigate("today");
    },
    onError: () => toast.add({ title: t("errors.generic"), type: "error" }),
  });

  const toggleLanguage = (language: string) => {
    setLanguages((current) =>
      current.includes(language)
        ? current.filter((l) => l !== language)
        : [...current, language],
    );
  };

  const steps = 5;
  const stepWhy = WHY_BY_STEP[step] as (typeof WHY_BY_STEP)[number];
  const canAdvance = step === 2 ? languages.length > 0 : true;

  const finish = () => {
    complete.mutate({
      datingGoal: goal,
      seeking,
      languages: languages as Array<"en" | "ar">,
      boundaries: boundaries
        .split("\n")
        .map((rule) => rule.trim())
        .filter(Boolean)
        .map((rule) => ({ category: "custom", rule })),
      automationMode: mode,
      voice: { tone, formality, humor, emojiUse },
    });
  };

  return (
    <main className="bg-background flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <div className="text-primary mb-2 flex items-center gap-2">
            <Icons.Logo className="text-primary h-7" />
          </div>
          <CardTitle className="text-xl">{t("onboarding.welcome")}</CardTitle>
          <CardDescription>
            {t("onboarding.welcomeDescription")}
          </CardDescription>
          <div
            className="bg-accent mt-3 h-1.5 w-full overflow-hidden rounded-full"
            role="progressbar"
            aria-label={t("onboarding.welcome")}
            aria-valuemin={0}
            aria-valuemax={steps}
            aria-valuenow={step + 1}
          >
            <div
              className="bg-primary h-full transition-all"
              style={{ width: `${((step + 1) / steps) * 100}%` }}
            />
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {step === 0 ? (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 font-medium">
                {t("onboarding.goalQuestion")}
              </legend>
              <div className="grid grid-cols-2 gap-2">
                {GOALS.map((g) => (
                  <ChoiceCard
                    key={g.id}
                    label={t(g.key)}
                    selected={goal === g.id}
                    onSelect={() => setGoal(g.id)}
                  />
                ))}
              </div>
            </fieldset>
          ) : null}

          {step === 1 ? (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 font-medium">
                {t("onboarding.seekingQuestion")}
              </legend>
              <div className="grid grid-cols-3 gap-2">
                {SEEKING.map((s) => (
                  <ChoiceCard
                    key={s}
                    label={t(SEEKING_LABELS[s])}
                    selected={seeking === s}
                    onSelect={() => setSeeking(s)}
                  />
                ))}
              </div>
            </fieldset>
          ) : null}

          {step === 2 ? (
            <fieldset className="flex flex-col gap-4">
              <legend className="font-medium">
                {t("onboarding.languagesQuestion")}
              </legend>
              <div className="grid grid-cols-2 gap-2">
                {["en", "ar"].map((language) => (
                  <ChoiceCard
                    key={language}
                    label={language === "en" ? "English" : "العربية"}
                    selected={languages.includes(language)}
                    onSelect={() => toggleLanguage(language)}
                  />
                ))}
              </div>
            </fieldset>
          ) : null}

          {step === 3 ? (
            <fieldset className="flex flex-col gap-4">
              <legend className="font-medium">
                {t("onboarding.voiceQuestion")}
              </legend>
              <div className="flex flex-col gap-2">
                <span className="text-muted-foreground text-xs">
                  {t("onboarding.toneLabel")}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {TONES.map((tone_) => (
                    <ChoiceCard
                      key={tone_}
                      label={t(TONE_LABELS[tone_])}
                      selected={tone === tone_}
                      onSelect={() => setTone(tone_)}
                    />
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <span className="text-muted-foreground text-xs">
                  {t("onboarding.formalityLabel")}
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {FORMALITIES.map((f) => (
                    <ChoiceCard
                      key={f}
                      label={t(FORMALITY_LABELS[f])}
                      selected={formality === f}
                      onSelect={() => setFormality(f)}
                    />
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <span className="text-muted-foreground text-xs">
                  {t("onboarding.humorLabel")}
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {HUMORS.map((h) => (
                    <ChoiceCard
                      key={h}
                      label={t(HUMOR_LABELS[h])}
                      selected={humor === h}
                      onSelect={() => setHumor(h)}
                    />
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <span className="text-muted-foreground text-xs">
                  {t("onboarding.emojiLabel")}
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {EMOJIS.map((e) => (
                    <ChoiceCard
                      key={e}
                      label={t(EMOJI_LABELS[e])}
                      selected={emojiUse === e}
                      onSelect={() => setEmojiUse(e)}
                    />
                  ))}
                </div>
              </div>
            </fieldset>
          ) : null}

          {step === 4 ? (
            <fieldset className="flex flex-col gap-4">
              <legend className="font-medium">
                {t("onboarding.automationQuestion")}
              </legend>
              <div className="flex flex-col gap-2">
                {AUTOMATION.map((m) => (
                  <ChoiceCard
                    key={m}
                    label={t(AUTOMATION_LABELS[m])}
                    description={t(AUTOMATION_DESCRIPTIONS[m])}
                    selected={mode === m}
                    onSelect={() => setMode(m)}
                  />
                ))}
              </div>
              <Textarea
                placeholder={t("onboarding.boundariesPlaceholder")}
                value={boundaries}
                onChange={(e) => setBoundaries(e.target.value)}
                rows={2}
                aria-label={t("onboarding.boundariesQuestion")}
              />
            </fieldset>
          ) : null}

          <p className="text-muted-foreground text-center text-xs">
            {stepWhy ? t(stepWhy) : null}
          </p>

          <div className="flex items-center justify-between pt-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => (step === 0 ? onExit?.() : setStep(step - 1))}
              className={cn({
                invisible: step === 0 && !onExit,
              })}
            >
              {step === 0 ? t("onboarding.skip") : t("onboarding.back")}
            </Button>
            {step < steps - 1 ? (
              <Button onClick={() => setStep(step + 1)} disabled={!canAdvance}>
                {t("onboarding.next")}
              </Button>
            ) : (
              <Button onClick={finish} disabled={complete.isPending}>
                {t("onboarding.finish")}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </main>
  );
};
