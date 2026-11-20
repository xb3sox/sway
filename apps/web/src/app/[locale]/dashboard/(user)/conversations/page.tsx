import { ConversationsScreen } from "@workspace/sway";

import { getMetadata } from "~/lib/metadata";
import { SwayShell } from "~/modules/sway/shell";

export const generateMetadata = getMetadata({
  title: "sway:nav.conversations",
  description: "sway:conversations.subtitle",
});

export default function ConversationsPage() {
  return (
    <SwayShell>
      <ConversationsScreen />
    </SwayShell>
  );
}
