import { getMetadata } from "~/lib/metadata";
import { SwaySettingsScreen } from "~/modules/sway/settings/sway-settings-screen";

export const generateMetadata = getMetadata({
  title: "sway:settings.title",
  description: "sway:settings.memoryDescription",
});

export default function SwaySettingsPage() {
  return <SwaySettingsScreen />;
}
