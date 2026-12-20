"use client";

import { useEffect, useRef, useState } from "react";

import { useTranslation } from "@workspace/i18n";
import { cn } from "@workspace/ui";
import { useMediaQuery } from "@workspace/ui-web/hooks/use-media-query";
import { Icons } from "@workspace/ui-web/icons";

import type { ReactNode, RefObject } from "react";

export const PlayButton = ({
  loop,
  className,
}: {
  loop: Loop;
  className?: string;
}) => {
  const { t } = useTranslation("marketing");
  const Icon = loop.isPlaying ? Icons.Pause : Icons.Play;

  return (
    <button
      type="button"
      onClick={loop.toggle}
      aria-label={t(loop.isPlaying ? "inside.demo.pause" : "inside.demo.play")}
      className={cn(
        "text-muted-foreground hover:text-foreground bg-card focus-visible:ring-ring absolute end-2 bottom-2 flex size-7 items-center justify-center rounded-md border transition-colors outline-none focus-visible:ring-2",
        className,
      )}
    >
      <Icon className="size-3.5" />
    </button>
  );
};

/**
 * Steps through a short demo while it is on screen. Starts and rests on
 * `rest`, a complete frame, so the server render shows a finished picture.
 * Under reduced motion it stays there until the visitor presses play.
 */
export const useLoop = ({
  steps,
  ms,
  rest,
}: {
  steps: number;
  ms: number;
  rest: number;
}): [RefObject<HTMLDivElement | null>, Loop] => {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useIsInView(ref, 0.4);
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
      isRunning: isInView && isPlaying,
      fade: isReduced ? 0 : 0.45,
      toggle: () => {
        setChoice(!isPlaying);
      },
      // Picking a frame by hand stops the loop there.
      select: (index: number) => {
        setStep(index);
        setChoice(false);
      },
    },
  ];
};

/**
 * One frame of a crossfade: CSS opacity transition, no animation library, so
 * the landing page ships and runs no Motion code.
 */
export const Fade = ({
  isActive,
  fade,
  children,
}: {
  isActive: boolean;
  fade: number;
  children: ReactNode;
}) => (
  <div
    aria-hidden={!isActive}
    className="absolute inset-0 transition-opacity ease-out"
    style={{ opacity: isActive ? 1 : 0, transitionDuration: `${fade}s` }}
  >
    {children}
  </div>
);

const useIsInView = (
  ref: RefObject<HTMLElement | null>,
  threshold: number,
): boolean => {
  const [isInView, setIsInView] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsInView(entry?.isIntersecting ?? false);
      },
      { threshold },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [ref, threshold]);

  return isInView;
};

export interface Loop {
  step: number;
  isPlaying: boolean;
  /** Playing and on screen: the interval is ticking. */
  isRunning: boolean;
  /** Crossfade seconds; none under reduced motion. */
  fade: number;
  toggle: () => void;
  select: (index: number) => void;
}
