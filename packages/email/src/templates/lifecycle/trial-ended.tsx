import { createLifecycleEmail } from "../_components/lifecycle-email";

/**
 * Trigger: the day a trial ends without a paid subscription.
 * Skip users who unsubscribed or did not consent to marketing email.
 */
export const TrialEnded = createLifecycleEmail("trialEnded");

export default TrialEnded;
