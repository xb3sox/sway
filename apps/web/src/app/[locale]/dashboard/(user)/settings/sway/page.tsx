import { SwaySettingsScreen } from "@workspace/sway";

import { getMetadata } from "~/lib/metadata";
import { SwayShell } from "~/modules/sway/shell";

export const generateMetadata = getMetadata({
  title: "sway:settings.title",
  description: "sway:settings.memoryDescription",
});

export default function SwaySettingsPage() {
  return (
    <SwayShell>
      <SwaySettingsScreen />
    </SwayShell>
  );
}
