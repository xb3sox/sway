import { blue } from "./colors/blue";
import { gray } from "./colors/gray";
import { green } from "./colors/green";
import { orange } from "./colors/orange";
import { red } from "./colors/red";
import { rose } from "./colors/rose";
import { states } from "./colors/states";
import { stone } from "./colors/stone";
import { violet } from "./colors/violet";
import { yellow } from "./colors/yellow";

import type { StateColors, ThemeColor, ThemeColors } from "../../types";

const withStates = ({ light, dark }: ThemeColors) => ({
  light: { ...light, ...states.light },
  dark: { ...dark, ...states.dark },
});

export const themes: Record<ThemeColor, ThemeColors & StateColors> = {
  orange: withStates(orange),
  blue: withStates(blue),
  gray: withStates(gray),
  green: withStates(green),
  red: withStates(red),
  rose: withStates(rose),
  stone: withStates(stone),
  violet: withStates(violet),
  yellow: withStates(yellow),
};
