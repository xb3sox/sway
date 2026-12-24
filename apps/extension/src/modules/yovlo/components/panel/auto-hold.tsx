import { useEffect, useState } from "react";

import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { AUTO_HOLD_MS, holdLeft } from "~/modules/yovlo/lib/auto-draft";
import { useAutoHold, useConversations, useT } from "~/modules/yovlo/lib/hooks";
import { outboxOp } from "~/modules/yovlo/lib/outbox";

import type { AutoHold } from "~/modules/yovlo/lib/storage";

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
  const share = Math.min(1, left / (AUTO_HOLD_MS / 1000));
  return (
    <section
      aria-label={t("chat.autoHold.label")}
      className="bg-card border-primary/40 mb-3 flex flex-col gap-3 overflow-hidden rounded-xl border p-3"
    >
      <div aria-hidden className="flex items-center gap-3">
        <span className="bg-muted text-foreground flex size-9 shrink-0 items-center justify-center rounded-full">
          <Icons.Clock className="size-4" />
        </span>
        <span className="min-w-0 flex-1 text-sm font-semibold">
          {t("chat.autoHold.title", { name, seconds: left })}
        </span>
      </div>
      {/* Time left as a bar that empties; words above say the same. */}
      <span aria-hidden className="bg-muted h-1 overflow-hidden rounded-full">
        <span
          className="bg-primary block h-full origin-left transition-transform duration-300 ease-linear motion-reduce:transition-none rtl:origin-right"
          style={{ transform: `scaleX(${share})` }}
        />
      </span>
      <p
        dir="auto"
        className="bg-draft text-draft-foreground rounded-2xl rounded-ee-md px-3 py-2 text-sm break-words"
      >
        {hold.text}
      </p>
      <Button
        variant="secondary"
        className="h-auto min-h-11 w-full whitespace-normal"
        onClick={() => void outboxOp({ kind: "keep", ref: hold })}
      >
        <Icons.X /> {t("chat.autoHold.cancel")}
      </Button>
    </section>
  );
};
