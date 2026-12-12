import { createLifecycleEmail } from "../_components/lifecycle-email";

/**
 * Trigger: 2 days after sign-up, when the extension has not signed in yet.
 * Skip users who unsubscribed or did not consent to marketing email.
 */
export const Activation = createLifecycleEmail("activation");

export default Activation;
