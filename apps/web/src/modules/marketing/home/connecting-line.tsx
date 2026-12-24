import { cn } from "@workspace/ui";

/**
 * The signature line: one stroke that loops around two people and ties them
 * together. It draws itself once on load (CSS only, see `.draw-line`); under
 * reduced motion it is simply there.
 */
export const ConnectingLine = ({ className }: { className?: string }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 600 400"
    fill="none"
    className={cn("pointer-events-none overflow-visible", className)}
  >
    <path
      d={PATH}
      pathLength={1}
      stroke="var(--primary)"
      strokeWidth="2.5"
      strokeLinecap="round"
      className="draw-line"
    />
  </svg>
);

// In from the headline side, a loop around each person, out past the frame.
const PATH =
  "M -70 330 C 40 320, 120 250, 150 170 C 185 70, 330 40, 372 120 C 405 185, 330 250, 262 222 C 200 196, 235 88, 340 78 C 400 72, 420 60, 468 52 C 560 38, 628 120, 590 200 C 562 258, 470 250, 452 190 C 436 136, 520 96, 640 150";
