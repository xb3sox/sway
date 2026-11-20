import { DiscoverScreen } from "@workspace/sway";

import { getMetadata } from "~/lib/metadata";
import { SwayShell } from "~/modules/sway/shell";

export const generateMetadata = getMetadata({
  title: "sway:nav.discover",
  description: "sway:discover.subtitle",
});

export default function DiscoverPage() {
  return (
    <SwayShell>
      <DiscoverScreen />
    </SwayShell>
  );
}
