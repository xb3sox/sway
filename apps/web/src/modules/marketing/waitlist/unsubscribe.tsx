"use client";

import { useEffect, useRef, useState } from "react";

import { useTranslation } from "@workspace/i18n";
import { Button } from "@workspace/ui-web/button";
import { FieldError } from "@workspace/ui-web/field";
import { Spinner } from "@workspace/ui-web/spinner";

import { leaveWaitlist } from "./submit";

/** A button, not an effect: a scanner that opens the link changes nothing. */
export function Unsubscribe({ token }: { readonly token: string }) {
  const { t } = useTranslation("marketing");
  const [status, setStatus] = useState<Status>("idle");
  const statusRef = useRef<HTMLParagraphElement>(null);

  // The button unmounts on success: keep keyboard focus on the confirmation.
  useEffect(() => {
    if (status === "done") statusRef.current?.focus();
  }, [status]);

  const onClick = async () => {
    setStatus("sending");
    setStatus((await leaveWaitlist(token)) ? "done" : "error");
  };

  if (status === "done") {
    return (
      <p
        ref={statusRef}
        role="status"
        tabIndex={-1}
        className="text-center outline-none"
      >
        {t("waitlist.unsubscribe.done")}
      </p>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <Button
        size="lg"
        onClick={() => void onClick()}
        disabled={status === "sending"}
        className="relative w-full sm:w-auto"
      >
        <span className={status === "sending" ? "opacity-0" : undefined}>
          {t("waitlist.unsubscribe.submit")}
        </span>
        {status === "sending" ? <Spinner className="absolute size-5" /> : null}
      </Button>
      {status === "error" ? (
        <FieldError className="text-center">
          {t("waitlist.unsubscribe.error")}
        </FieldError>
      ) : null}
    </div>
  );
}

type Status = "idle" | "sending" | "done" | "error";
