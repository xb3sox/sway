import { createLifecycleEmail } from "../_components/lifecycle-email";

/**
 * Trigger: once, right after the user verifies their email address.
 * Skip users who unsubscribed or did not consent to marketing email.
 */
export const Welcome = createLifecycleEmail("welcome");

export default Welcome;
