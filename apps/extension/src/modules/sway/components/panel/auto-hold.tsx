import { useEffect, useState } from "react";

import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { holdLeft } from "~/modules/sway/lib/auto-draft";
import { useAutoHold, useConversations, useT } from "~/modules/sway/lib/hooks";
import { outboxOp } from "~/modules/sway/lib/outbox";

import type { AutoHold } from "~/modules/sway/lib/storage";

/**
 * Autopilot's next message, a few seconds before the Tinder tab types it:
 * Cancel keeps it as a draft for the user to send (or not).
 */
export const AutoHoldBar = () => {
  const { t } = useT();
  const hold = useAutoHold();
  const [now, setNow] = useState(Date.now);
  // Until the Tinder tab types it or the window goes stale: Cancel still
  // works at 0s (the tab checks again right before its click).
  const left = holdLeft(hold, now);
  const open = hold !== null && left !== null;

  useEffect(() => {
    if (!hold) return;
    // Shows within a tick of the window opening (an older `now` reads none).
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [hold]);

  return (
    <>
      {/* Always mounted, so screen readers announce the text when it
          appears; the ticking count below is for sighted users only. */}
      <p role="status" className="sr-only">
        {open ? t("chat.autoHold.label") : ""}
      </p>
      {hold && left !== null ? <HoldCard hold={hold} left={left} /> : null}
    </>
  );
};

const HoldCard = ({ hold, left }: { hold: AutoHold; left: number }) => {
  const { t } = useT();
  const name =
    useConversations().find((c) => c.matchId === hold.matchId)?.name ?? "";
  return (
    <section
      aria-label={t("chat.autoHold.label")}
      className="bg-primary/10 border-primary/30 mb-3 flex flex-col gap-2 rounded-xl border p-3"
    >
      <p aria-hidden className="flex items-center gap-1.5 text-xs font-medium">
        <Icons.Clock className="size-3.5 shrink-0" />
        {t("chat.autoHold.title", { name, seconds: left })}
      </p>
      <p dir="auto" className="text-sm break-words">
        {hold.text}
      </p>
      <Button
        size="sm"
        variant="outline"
        className="h-9 self-start"
        onClick={() => void outboxOp({ kind: "keep", ref: hold })}
      >
        <Icons.X /> {t("chat.autoHold.cancel")}
      </Button>
    </section>
  );
};
