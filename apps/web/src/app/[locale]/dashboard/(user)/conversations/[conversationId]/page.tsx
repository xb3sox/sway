import { getMetadata } from "~/lib/metadata";
import { ConversationDetail } from "~/modules/sway/conversations/conversation-detail";

export const generateMetadata = getMetadata({
  title: "sway:nav.conversations",
  description: "sway:conversations.subtitle",
});

export default function ConversationDetailPage() {
  return <ConversationDetail />;
}
