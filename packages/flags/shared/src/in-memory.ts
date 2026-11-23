import { Flag } from "./keys";

export const inMemoryConfig = {
  [Flag.DEMO]: {
    disabled: false,
    variants: {
      on: true,
      off: false,
    },
    defaultVariant: "on",
  },
  [Flag.SWAY_AUTOMATION]: {
    disabled: false,
    variants: {
      on: true,
      off: false,
    },
    defaultVariant: "on",
  },
  [Flag.SWAY_PHOTO_OPENERS]: {
    disabled: false,
    variants: {
      on: true,
      off: false,
    },
    defaultVariant: "on",
  },
} as const;
