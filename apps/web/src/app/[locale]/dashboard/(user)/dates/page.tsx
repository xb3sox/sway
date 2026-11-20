import { DatesScreen } from "@workspace/sway";

import { getMetadata } from "~/lib/metadata";
import { SwayShell } from "~/modules/sway/shell";

export const generateMetadata = getMetadata({
  title: "sway:nav.dates",
  description: "sway:dates.subtitle",
});

export default function DatesPage() {
  return (
    <SwayShell>
      <DatesScreen />
    </SwayShell>
  );
}
