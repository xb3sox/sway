"use client";

import { motion, useInView } from "motion/react";
import { useRef } from "react";

import { cn } from "@workspace/ui";
import { useMediaQuery } from "@workspace/ui-web/hooks/use-media-query";

/**
 * The signature line: one stroke that loops around two people and ties them
 * together. It draws itself once when it comes on screen; under reduced
 * motion it is simply there.
 */
export const ConnectingLine = ({ className }: { className?: string }) => {
  const ref = useRef<SVGSVGElement>(null);
  const isInView = useInView(ref, { once: true, amount: 0.3 });
  const isReduced = useMediaQuery("(prefers-reduced-motion: reduce)");

  return (
    <svg
      ref={ref}
      aria-hidden="true"
      viewBox="0 0 600 400"
      fill="none"
      className={cn("pointer-events-none overflow-visible", className)}
    >
      <motion.path
        d={PATH}
        stroke="var(--brand)"
        strokeWidth="2.5"
        strokeLinecap="round"
        initial={false}
        animate={{ pathLength: isReduced || isInView ? 1 : 0 }}
        transition={{ duration: isReduced ? 0 : 1.6, ease: [0.65, 0, 0.35, 1] }}
      />
    </svg>
  );
};

// In from the headline side, a loop around each person, out past the frame.
const PATH =
  "M -70 330 C 40 320, 120 250, 150 170 C 185 70, 330 40, 372 120 C 405 185, 330 250, 262 222 C 200 196, 235 88, 340 78 C 400 72, 420 60, 468 52 C 560 38, 628 120, 590 200 C 562 258, 470 250, 452 190 C 436 136, 520 96, 640 150";
