import { ThemeMode } from "../../../types";

import type { StateColors } from "../../../types";

/**
 * Peach is not sent yet, ink is sent, grey is theirs (docs/BRAND.md).
 * "Confirmed" is `success` and "stop" is `destructive` in the theme itself.
 */
export const states = {
  [ThemeMode.LIGHT]: {
    draft: [0.86294, 0.08974, 58.548],
    "draft-foreground": [0.21145, 0.00602, 301.035],
    "draft-edge": [0.49662, 0.09935, 48.428],
    sent: [0.21145, 0.00602, 301.035],
    "sent-foreground": [1, 0, 0],
    theirs: [0.93955, 0.00863, 67.721],
    "theirs-foreground": [0.21145, 0.00602, 301.035],
  },
  [ThemeMode.DARK]: {
    draft: [0.86294, 0.08974, 58.548],
    "draft-foreground": [0.21145, 0.00602, 301.035],
    "draft-edge": [0.86294, 0.08974, 58.548],
    sent: [0.4847, 0.01604, 60.306],
    "sent-foreground": [0.98757, 0.00852, 67.727],
    theirs: [0.3011, 0.01017, 61.096],
    "theirs-foreground": [0.98757, 0.00852, 67.727],
  },
} satisfies StateColors;
