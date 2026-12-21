import { Message, onMessage } from "~/lib/messaging";
import { runOutboxOp } from "~/modules/yovlo/lib/outbox";

// The one writer of the outbox: panel Sends and the Tinder tab's claims
// arrive here and run one at a time.
onMessage(Message.OUTBOX, ({ data }) => runOutboxOp(data));
