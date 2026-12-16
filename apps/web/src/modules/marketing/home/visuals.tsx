"use client";

import { motion, useInView } from "motion/react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { useTranslation } from "@workspace/i18n";
import { cn } from "@workspace/ui";
import { useMediaQuery } from "@workspace/ui-web/hooks/use-media-query";
import { Icons } from "@workspace/ui-web/icons";

import {
  aiOptions,
  demoDrafts,
  demoMatch,
  panelCapture,
} from "~/modules/marketing/home/content";

import type { ComponentProps, ReactNode, RefObject } from "react";

/** Three drafts arrive, one is picked, Send is pressed. */
export const DraftsVisual = () => {
  const { t } = useTranslation("marketing");
  const [ref, loop] = useLoop({ steps: 5, ms: 1400, rest: 2 });
  const { step } = loop;
  const hasDrafts = step >= 1;
  const isSent = step >= 3;

  return (
    <Stage stageRef={ref} loop={loop} isDecorative>
      <Panel>
        <div className="flex items-center gap-2">
          <span className="bg-primary/15 text-primary flex size-6 items-center justify-center rounded-full text-xs font-semibold">
            {demoMatch.charAt(0)}
          </span>
          <span className="text-sm font-medium">{demoMatch}</span>
        </div>
        <p className="bg-muted w-fit rounded-2xl rounded-ss-sm px-3 py-1.5 text-sm">
          {t("inside.demo.them")}
        </p>
        <div className="border-primary/30 flex flex-col gap-1.5 rounded-lg border p-2">
          <span className="text-primary flex items-center gap-1 text-xs font-medium">
            <Icons.Sparkles className="size-3" />
            {t("inside.demo.suggested")}
          </span>
          {demoDrafts.map((draft, index) => (
            <motion.p
              key={draft}
              initial={false}
              animate={{ opacity: hasDrafts ? 1 : 0, y: hasDrafts ? 0 : 6 }}
              transition={{
                duration: 0.3,
                ease: "easeOut",
                delay: step === 1 ? index * 0.12 : 0,
              }}
              className={cn(
                "flex gap-2 rounded-md border px-2 py-1.5 text-xs transition-colors duration-200",
                step >= 2 && index === 0
                  ? "border-primary bg-primary/10 text-foreground"
                  : "text-muted-foreground",
              )}
            >
              <span className="tabular-nums">{index + 1}</span>
              <span className="truncate">{t(`inside.demo.${draft}`)}</span>
            </motion.p>
          ))}
          <motion.span
            initial={false}
            animate={{ scale: step === 3 ? 0.94 : 1 }}
            transition={{ duration: 0.15 }}
            className={cn(
              "flex items-center justify-center gap-1.5 self-end rounded-md px-3 py-1 text-xs font-medium transition-colors duration-200",
              isSent
                ? "bg-success/15 text-success"
                : "bg-primary text-primary-foreground",
            )}
          >
            {isSent ? (
              <Icons.Check className="size-3" />
            ) : (
              <Icons.Send className="size-3" />
            )}
            {isSent ? t("inside.demo.sent") : t("inside.demo.send")}
          </motion.span>
        </div>
      </Panel>
    </Stage>
  );
};

const COUNTDOWN = 10;
const RING = 2 * Math.PI * 16;

/** Autopilot's ten-second window: a ring counts down beside Cancel. */
export const ModesVisual = () => {
  const { t } = useTranslation("marketing");
  const [ref, loop] = useLoop({ steps: COUNTDOWN + 3, ms: 1000, rest: 3 });
  const { step } = loop;
  const elapsed = Math.min(step, COUNTDOWN);
  const isSent = step >= COUNTDOWN;

  return (
    <Stage stageRef={ref} loop={loop} isDecorative>
      <Panel>
        <div className="bg-muted grid grid-cols-2 gap-1 rounded-lg p-1 text-xs font-medium">
          <span className="text-muted-foreground flex items-center justify-center gap-1.5 py-1.5">
            <Icons.Sparkles className="size-3" />
            {t("inside.modes.copilot")}
          </span>
          <span className="bg-primary text-primary-foreground flex items-center justify-center gap-1.5 rounded-md py-1.5">
            <Icons.Bot className="size-3" />
            {t("inside.modes.autopilot")}
          </span>
        </div>
        <p className="bg-primary/10 ms-auto w-fit max-w-[85%] rounded-2xl rounded-ee-sm px-3 py-1.5 text-sm">
          {t("inside.demo.draft1")}
        </p>
        <div className="flex items-center gap-3 rounded-lg border p-2">
          <span className="relative flex size-10 shrink-0 items-center justify-center">
            <svg viewBox="0 0 40 40" className="absolute inset-0 -rotate-90">
              <circle
                cx="20"
                cy="20"
                r="16"
                fill="none"
                strokeWidth="3"
                className="stroke-muted"
              />
              <motion.circle
                cx="20"
                cy="20"
                r="16"
                fill="none"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={RING}
                initial={false}
                animate={{ strokeDashoffset: (RING * elapsed) / COUNTDOWN }}
                transition={{
                  duration: step === 0 ? 0 : 1,
                  ease: "linear",
                }}
                className={isSent ? "stroke-success" : "stroke-primary"}
              />
            </svg>
            {isSent ? (
              <Icons.Check className="text-success size-4" />
            ) : (
              <span className="text-xs font-semibold tabular-nums">
                {COUNTDOWN - elapsed}
              </span>
            )}
          </span>
          <span className="text-muted-foreground flex-1 text-xs">
            {isSent ? t("inside.demo.sent") : t("inside.modes.cancel")}
          </span>
          <span
            className={cn(
              "rounded-md border px-2.5 py-1 text-xs font-medium transition-opacity duration-200",
              isSent && "opacity-40",
            )}
          >
            {t("inside.demo.cancel")}
          </span>
        </div>
      </Panel>
    </Stage>
  );
};

/** Auto tries the AIs you set up, in order, until one answers. */
const ANSWERS_AT = 1;

export const AiVisual = () => {
  const { t } = useTranslation("marketing");
  const [ref, loop] = useLoop({ steps: 5, ms: 1100, rest: 2 });
  const { step } = loop;
  const trying = Math.min(step, ANSWERS_AT);
  const hasAnswer = step > ANSWERS_AT;

  return (
    <Stage stageRef={ref} loop={loop}>
      <Panel>
        <p className="text-muted-foreground text-xs">{t("inside.demo.auto")}</p>
        <ul className="flex flex-col gap-1.5">
          {aiOptions.map((option, index) => {
            const isActive = index === trying;
            const isDone = isActive && hasAnswer;
            return (
              <li
                key={option}
                className={cn(
                  "flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs transition-colors duration-300",
                  isActive
                    ? "border-primary/50 bg-primary/5 text-foreground"
                    : "text-muted-foreground",
                )}
              >
                <span className="tabular-nums" aria-hidden="true">
                  {index + 1}
                </span>
                <span className="flex-1">
                  {t(`inside.ai.options.${option}`)}
                </span>
                <span aria-hidden="true" className="flex size-4 items-center">
                  {isDone ? (
                    <Icons.Check className="text-success size-3.5" />
                  ) : (
                    isActive && (
                      <Icons.Loader2
                        className={cn(
                          "text-primary size-3.5",
                          loop.isPlaying && "motion-safe:animate-spin",
                        )}
                      />
                    )
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </Panel>
    </Stage>
  );
};

/** The same Today screen, switching between English and Arabic. */
export const LanguageVisual = () => {
  const { t } = useTranslation("marketing");
  const [ref, loop] = useLoop({ steps: 2, ms: 3200, rest: 1 });
  const { step } = loop;

  return (
    <div
      ref={ref}
      className="bg-background relative mx-auto aspect-[5/4] w-full max-w-sm overflow-hidden rounded-t-xl border border-b-0"
    >
      {languageCaptures.map(({ src, alt }, index) => (
        <motion.div
          key={src}
          initial={false}
          animate={{ opacity: step === index ? 1 : 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="absolute inset-0"
          aria-hidden={step !== index}
        >
          <Image
            src={src}
            alt={t(alt)}
            width={panelCapture.width}
            height={panelCapture.height}
            sizes="(max-width: 768px) 90vw, 384px"
            className="absolute inset-x-0 top-0 h-auto w-full"
          />
        </motion.div>
      ))}
      <PlayButton loop={loop} />
    </div>
  );
};

const languageCaptures = [
  { src: "/images/panel/today-en.png", alt: "steps.step.open.alt" },
  { src: "/images/panel/today-ar.png", alt: "inside.language.alt" },
] as const;

const Stage = ({
  stageRef,
  loop,
  isDecorative = false,
  children,
}: {
  stageRef: RefObject<HTMLDivElement | null>;
  loop: Loop;
  isDecorative?: boolean;
  children: ReactNode;
}) => {
  return (
    <div
      ref={stageRef}
      className="bg-muted/40 relative flex min-h-72 items-center justify-center overflow-hidden rounded-lg border [background-image:radial-gradient(var(--border)_1px,transparent_1px)] [background-size:16px_16px] p-4"
    >
      <div
        aria-hidden={isDecorative}
        className="flex w-full items-center justify-center"
      >
        {children}
      </div>
      <PlayButton loop={loop} />
    </div>
  );
};

const PlayButton = ({ loop }: { loop: Loop }) => {
  const { t } = useTranslation("marketing");
  const Icon = loop.isPlaying ? Icons.Pause : Icons.Play;

  return (
    <button
      type="button"
      onClick={loop.toggle}
      aria-label={t(loop.isPlaying ? "inside.demo.pause" : "inside.demo.play")}
      className="text-muted-foreground hover:text-foreground bg-card focus-visible:ring-ring absolute end-2 bottom-2 flex size-7 items-center justify-center rounded-md border transition-colors outline-none focus-visible:ring-2"
    >
      <Icon className="size-3.5" />
    </button>
  );
};

const Panel = ({ className, ...props }: ComponentProps<"div">) => (
  <div
    {...props}
    className={cn(
      "bg-card flex w-full max-w-xs flex-col gap-2.5 rounded-xl border p-3",
      className,
    )}
  />
);

/**
 * Steps through a short demo while it is on screen. Starts and rests on
 * `rest`, a complete frame, so the server render shows a finished picture.
 * Under reduced motion it stays there until the visitor presses play.
 */
const useLoop = ({
  steps,
  ms,
  rest,
}: {
  steps: number;
  ms: number;
  rest: number;
}): [RefObject<HTMLDivElement | null>, Loop] => {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { amount: 0.4 });
  // Stable on the server and through hydration, unlike Motion's hook.
  const isReduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [choice, setChoice] = useState<boolean | null>(null);
  const [step, setStep] = useState(rest);
  const isPlaying = choice ?? !isReduced;

  useEffect(() => {
    if (!isInView || !isPlaying) return;
    const id = setInterval(() => {
      setStep((current) => (current + 1) % steps);
    }, ms);
    return () => {
      clearInterval(id);
    };
  }, [isInView, isPlaying, steps, ms]);

  return [
    ref,
    {
      step,
      isPlaying,
      toggle: () => {
        setChoice(!isPlaying);
      },
    },
  ];
};

interface Loop {
  step: number;
  isPlaying: boolean;
  toggle: () => void;
}
