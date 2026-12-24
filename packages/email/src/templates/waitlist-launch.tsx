import { createLifecycleEmail } from "./_components/lifecycle-email";

/** Trigger: by the owner, once, when YOVLO can be installed. */
export const WaitlistLaunch = createLifecycleEmail("waitlistLaunch");

export default WaitlistLaunch;
