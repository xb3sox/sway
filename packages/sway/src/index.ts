/**
 * SWAY product screens shared by the web dashboard and the browser extension.
 * Shells provide navigation + the API client via SwayShellProvider and
 * setSwayApiClient; screens are shell-agnostic.
 */
export {
  ButtonLink,
  SwayLink,
  SwayPage,
  SwayShellProvider,
  useSwayShell,
} from "./shell";
export type { SwayDestination, SwayLinkProps } from "./shell";

export { getSwayApiClient, setSwayApiClient } from "./lib/client";
export type { SwayApiClient } from "./lib/client";

export { invalidateSway, swayMutations, swayQueries } from "./lib/api";

export { EmptyState } from "./components/empty-state";
export { EngineBadge, engineLabelKey } from "./components/engine-badge";

export { TodayScreen } from "./today/today-screen";
export { DiscoverScreen } from "./discover/discover-screen";
export { ConversationsScreen } from "./conversations/conversations-screen";
export { ConversationDetail } from "./conversations/conversation-detail";
export { DatesScreen } from "./dates/dates-screen";
export { SwaySettingsScreen } from "./settings/sway-settings-screen";
export { OnboardingScreen } from "./onboarding/onboarding-screen";
