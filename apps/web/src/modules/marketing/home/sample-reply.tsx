"use client";

import { useState, useSyncExternalStore } from "react";

import { cn } from "@workspace/ui";
import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import type { ReactNode } from "react";

/**
 * The reply a visitor can send in the opening. It lives on this page only: no
 * request, no storage, no analytics.
 */
export const SampleReply = ({
  text,
  words,
  tone,
  extras,
}: {
  text: string;
  words: {
    draft: string;
    sent: string;
    send: string;
    note: string;
    again: string;
  };
  /** What the panel shows around a draft; gone once it is sent. */
  tone: ReactNode;
  extras: ReactNode;
}) => {
  const [isSent, setIsSent] = useState(false);
  /** Empty until the visitor acts, so the page load announces nothing. */
  const [spoken, setSpoken] = useState("");
  const isReady = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const StateIcon = isSent ? Icons.Check : Icons.Pencil;

  const handleClick = () => {
    setSpoken(isSent ? words.draft : `${words.sent}. ${words.note}`);
    setIsSent(!isSent);
  };

  return (
    <div className="md:border-input md:bg-card mt-1 grid gap-2 md:rounded-[20px] md:border md:px-3.5 md:pt-3 md:pb-3.5">
      <div className="flex min-h-5 items-center justify-between text-[13px] leading-[18px] font-bold">
        <span className="flex items-center gap-1.5">
          <StateIcon aria-hidden="true" className="size-4 shrink-0" />
          {isSent ? words.sent : words.draft}
        </span>
        {isSent ? null : tone}
      </div>

      <p
        data-sample={isSent ? "sent" : "draft"}
        className={cn(
          "relative z-10 ms-3 rounded-[26px] rounded-ee-[7px] border-[1.5px] px-5 pt-4 pb-[18px] text-[22px] leading-[29px] font-semibold tracking-[-0.02em] text-balance transition-colors duration-(--duration-component) ease-out motion-reduce:duration-0 md:ms-0 md:rounded-[32px] md:rounded-ee-lg md:px-7 md:pt-[22px] md:pb-6 md:text-[30px] md:leading-[38px] lg:ms-(--sample-out) rtl:leading-[1.45] rtl:tracking-normal",
          isSent
            ? "border-sent bg-sent text-sent-foreground"
            : "border-draft-edge bg-draft text-draft-foreground",
        )}
      >
        {text}
      </p>

      <Button
        onClick={handleClick}
        disabled={!isReady}
        variant={isSent ? "outline" : "default"}
        className="ms-3 mt-1 min-h-12 text-[15px] font-bold md:ms-0"
      >
        {isSent ? (
          <Icons.RefreshCw aria-hidden="true" />
        ) : (
          <Icons.SendHorizontal aria-hidden="true" className="rtl:rotate-180" />
        )}
        {isSent ? words.again : words.send}
      </Button>
      <p className="text-muted-foreground text-center text-[13px] leading-[18px]">
        {words.note}
      </p>
      {isSent ? null : extras}

      <span role="status" className="sr-only">
        {spoken}
      </span>
    </div>
  );
};

/** Nothing to follow: a press works once the page has loaded its script. */
const subscribe = () => () => undefined;
