import { randomInt } from "node:crypto";

/** Each browser is its own visitor to the limits on sign-in and email. */
export const visitor = () => ({
  "x-forwarded-for": `10.${randomInt(1, 255)}.${randomInt(255)}.${randomInt(1, 255)}`,
});
