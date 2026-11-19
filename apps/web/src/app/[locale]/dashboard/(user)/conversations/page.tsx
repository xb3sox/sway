import { getMetadata } from "~/lib/metadata";
import { ConversationsScreen } from "~/modules/sway/conversations/conversations-screen";

export const generateMetadata = getMetadata({
  title: "sway:nav.conversations",
  description: "sway:conversations.subtitle",
});

export default function ConversationsPage() {
  return <ConversationsScreen />;
}
