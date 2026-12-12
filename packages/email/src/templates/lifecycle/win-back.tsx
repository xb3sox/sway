import { createLifecycleEmail } from "../_components/lifecycle-email";

/**
 * Trigger: 30 days without a sign-in, for users with no active subscription; once per user.
 * Skip users who unsubscribed or did not consent to marketing email.
 */
export const WinBack = createLifecycleEmail("winBack");

export default WinBack;
