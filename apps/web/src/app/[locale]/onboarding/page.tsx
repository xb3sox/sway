import { redirect } from "next/navigation";

import { handle } from "@workspace/api/utils";

import { pathsConfig } from "~/config/paths";
import { api } from "~/lib/api/server";
import { getSession } from "~/lib/auth/server";
import { getMetadata } from "~/lib/metadata";
import { OnboardingScreen } from "~/modules/sway/onboarding/onboarding-screen";

export const generateMetadata = getMetadata({
  title: "sway:onboarding.welcome",
  description: "sway:onboarding.welcomeDescription",
});

export default async function OnboardingPage() {
  const session = await getSession();

  if (!session?.user) {
    return redirect(pathsConfig.auth.login);
  }

  // Already onboarded? Go straight to Today. Transient API errors fail open.
  const preferences = await handle(api.sway.preferences.$get, {
    throwOnError: false,
  })({});

  if (preferences?.preferences) {
    return redirect(pathsConfig.dashboard.user.index);
  }

  return <OnboardingScreen />;
}
