import { createLifecycleEmail } from "../_components/lifecycle-email";

/**
 * Trigger: 3 days before a trial ends, while the subscription is still trialing.
 * Skip users who unsubscribed or did not consent to marketing email.
 */
export const TrialEnding = createLifecycleEmail("trialEnding");

export default TrialEnding;
