import { TodayScreen } from "@workspace/sway";

import { getMetadata } from "~/lib/metadata";
import { SwayShell } from "~/modules/sway/shell";

export const generateMetadata = getMetadata({
  title: "sway:nav.today",
  description: "sway:today.subtitle",
});

export default function TodayPage() {
  return (
    <SwayShell>
      <TodayScreen />
    </SwayShell>
  );
}
