import { Message, onMessage } from "~/lib/messaging";
import { applyContentSettings } from "~/modules/yovlo/lib/settings-relay";

// The Tinder tab's only settings writer: it can't touch chrome.storage's
// settings itself (actions and AI picks come from extension pages only).
onMessage(Message.SETTINGS, ({ data, sender }) =>
  applyContentSettings(data, sender),
);
