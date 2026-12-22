import { Flag } from "./keys";

export const inMemoryConfig = {
  [Flag.YOVLO_AUTOMATION]: {
    disabled: false,
    variants: {
      on: true,
      off: false,
    },
    defaultVariant: "on",
  },
  [Flag.YOVLO_PHOTO_OPENERS]: {
    disabled: false,
    variants: {
      on: true,
      off: false,
    },
    defaultVariant: "on",
  },
} as const;
