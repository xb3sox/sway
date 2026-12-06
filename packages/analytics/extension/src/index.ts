import { strategy } from "./providers";

export const { track, identify, reset } = strategy;
/** True when events are actually sent (the same check every provider makes). */
export { hasTechnicalAndInteractionConsent as hasUsageConsent } from "./providers/data-collection";
