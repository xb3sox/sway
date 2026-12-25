import { useEffect, useRef, useState } from "react";

import { cn } from "@workspace/ui";
import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { useT } from "~/modules/yovlo/lib/hooks";
import {
  answerSurvey,
  checkSurvey,
  dismissSurvey,
} from "~/modules/yovlo/lib/survey";
import { QUIT_REASONS } from "~/modules/yovlo/lib/telemetry";

import { Card, RadioGroup } from "./kit";

import type { QuitReason } from "~/modules/yovlo/lib/telemetry";

const SCORES = Array.from({ length: 11 }, (_, i) => i);

/**
 * Tester survey, once, about a week after first use: how likely they are to
 * recommend YOVLO (0-10) and what almost made them quit (fixed choices, so no
 * free text ever leaves the device). Only with usage stats on.
 */
export const TesterSurvey = () => {
  const { t } = useT();
  const [step, setStep] = useState<"hidden" | "open" | "thanks">("hidden");
  const [score, setScore] = useState<number | null>(null);
  const [reason, setReason] = useState<QuitReason | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const status = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    let isActive = true;
    void (async () => {
      const isDue = await checkSurvey().catch(() => false);
      if (isActive && isDue) setStep("open");
    })();
    return () => {
      isActive = false;
    };
  }, []);

  // Focus follows the thanks: the Send button it replaced is gone.
  useEffect(() => {
    if (step === "thanks") status.current?.focus();
  }, [step]);

  if (step === "hidden") return null;

  const send = async () => {
    if (score === null || isBusy) return;
    setIsBusy(true);
    await answerSurvey(score, reason ?? undefined).catch(() => undefined);
    setStep("thanks");
  };

  const dismiss = async () => {
    if (isBusy) return;
    setIsBusy(true);
    await dismissSurvey().catch(() => undefined);
    setStep("hidden");
  };

  return (
    <div className="flex flex-col">
      {step === "open" ? (
        <SurveyForm
          score={score}
          reason={reason}
          isBusy={isBusy}
          onScore={setScore}
          onReason={setReason}
          onSend={() => void send()}
          onDismiss={() => void dismiss()}
        />
      ) : null}
      {/* Mounted with the form, so the thanks is announced when it appears. */}
      <p
        ref={status}
        role="status"
        tabIndex={-1}
        className={
          step === "thanks"
            ? "bg-card rounded-xl border p-3 text-sm outline-none"
            : "sr-only"
        }
      >
        {step === "thanks" ? t("survey.thanks") : ""}
      </p>
    </div>
  );
};

interface SurveyFormProps {
  score: number | null;
  reason: QuitReason | null;
  isBusy: boolean;
  onScore: (score: number) => void;
  onReason: (reason: QuitReason) => void;
  onSend: () => void;
  onDismiss: () => void;
}

const SurveyForm = ({
  score,
  reason,
  isBusy,
  onScore,
  onReason,
  onSend,
  onDismiss,
}: SurveyFormProps) => {
  const { t } = useT();

  return (
    <Card className="border-primary/40 flex flex-col gap-3">
      <span className="flex items-center justify-between gap-2 text-sm font-medium">
        <span className="flex items-center gap-2">
          <Icons.MessageCircle className="text-primary size-4" aria-hidden />
          {t("survey.title")}
        </span>
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label={t("survey.skip")}
          title={t("survey.skip")}
          disabled={isBusy}
          onClick={onDismiss}
        >
          <Icons.X />
        </Button>
      </span>

      <div className="flex flex-col gap-1.5">
        <span className="text-sm">{t("survey.score")}</span>
        <RadioGroup
          label={t("survey.score")}
          className="grid grid-cols-11 gap-1"
        >
          {SCORES.map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={score === n}
              onClick={() => onScore(n)}
              className={cn(
                "h-9 rounded-md border text-xs tabular-nums transition-colors",
                score === n
                  ? "border-primary bg-primary text-primary-foreground"
                  : "hover:border-primary/60",
              )}
            >
              {n}
            </button>
          ))}
        </RadioGroup>
        <span
          aria-hidden
          className="text-muted-foreground flex justify-between text-xs"
        >
          <span>{t("survey.low")}</span>
          <span>{t("survey.high")}</span>
        </span>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-sm">{t("survey.quit")}</span>
        <RadioGroup label={t("survey.quit")} className="flex flex-wrap gap-1.5">
          {QUIT_REASONS.map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={reason === r}
              onClick={() => onReason(r)}
              className={cn(
                "min-h-9 rounded-full border px-3 text-xs transition-colors",
                reason === r
                  ? "border-primary bg-primary text-primary-foreground"
                  : "hover:border-primary/60",
              )}
            >
              {t(`survey.reasons.${r}`)}
            </button>
          ))}
        </RadioGroup>
      </div>

      <div className="flex gap-2">
        <Button
          className="h-10 flex-1"
          disabled={score === null || isBusy}
          onClick={onSend}
        >
          {t("survey.send")}
        </Button>
        <Button
          variant="ghost"
          className="h-10"
          disabled={isBusy}
          onClick={onDismiss}
        >
          {t("survey.skip")}
        </Button>
      </div>
      <p className="text-muted-foreground text-xs">{t("survey.privacy")}</p>
    </Card>
  );
};
