import * as z from "zod";

import type { Preset } from "envin/types";

export const sharedPreset = {
  id: "shared",
  server: {
    EMAIL_FROM: z.string(),
  },
} as const satisfies Preset;
