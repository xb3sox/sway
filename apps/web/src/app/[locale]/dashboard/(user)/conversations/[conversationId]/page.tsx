import { ConversationDetail } from "@workspace/sway";

import { getMetadata } from "~/lib/metadata";
import { SwayShell } from "~/modules/sway/shell";

export const generateMetadata = getMetadata({
  title: "sway:nav.conversations",
  description: "sway:conversations.subtitle",
});

export default async function ConversationDetailPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  const { conversationId } = await params;

  return (
    <SwayShell>
      <ConversationDetail conversationId={conversationId} />
    </SwayShell>
  );
}
