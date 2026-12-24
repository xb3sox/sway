import { cn } from "@workspace/ui";
import { Button, buttonVariants } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { useAiNeed } from "~/modules/yovlo/lib/ai-need";
import { useT } from "~/modules/yovlo/lib/hooks";
import { isNotThere } from "~/modules/yovlo/lib/llm";
import { markCheckout } from "~/modules/yovlo/lib/plan-refresh";

import { BILLING_URL, PRICING_URL, SIGN_IN_URL } from "./account";
import { CloudConsent } from "./consent";
import { useNav } from "./kit";

import type { AiNeed } from "~/modules/yovlo/lib/ai-need";
import type { DraftErrorKey } from "~/modules/yovlo/lib/llm";

/** What happened, in words. */
export const AI_NEED_TEXT = {
  connect: "ai.pick",
  signIn: "ai.pick",
  cloudOff: "ai.cloudOff",
  freeUsed: "ai.freeUsed",
  paymentDue: "ai.paymentDue",
  planEnded: "ai.planEnded",
} as const satisfies Record<AiNeed, string>;

/** That failure means nothing is set up: the notice says more than the cause. */
export const useNeedsAi = (failed: DraftErrorKey | null) => {
  const { need } = useAiNeed();
  return need !== null && failed !== null && isNotThere(failed);
};

/** The button just pressed may be gone: the keyboard goes on from the answer. */
const keepFocus = (node: HTMLElement | null) => {
  if (node && document.activeElement === document.body)
    node.focus({ preventScroll: true });
};

const WIDE = "h-auto min-h-11 w-full whitespace-normal";

/** Writing with what may be there: an Ollama that was never tested. */
export interface TryWriting {
  label: string;
  isDisabled?: boolean;
  onWrite: () => void;
}

/** No AI is known to work: why, and the one control that fixes it. */
export const AiNotice = ({
  onReady,
  isAnswer = false,
  tryWriting,
}: {
  /** Cloud was turned on here. */
  onReady?: () => void;
  /** It answers a tap: read out at once. */
  isAnswer?: boolean;
  /** This screen's own Write button, shown while something untested may answer. */
  tryWriting?: TryWriting;
}) => {
  const { t } = useT();
  const nav = useNav();
  const { need, canTry, plusOnSale } = useAiNeed();
  if (!need) return null;

  // In the sentence, not one more row: that would push buttons out of view.
  const link =
    need === "signIn"
      ? ({ href: SIGN_IN_URL, text: "ai.signIn" } as const)
      : need === "freeUsed" && plusOnSale
        ? ({ href: PRICING_URL, text: "account.upgrade" } as const)
        : null;

  const write =
    tryWriting && canTry ? (
      <Button
        size="lg"
        variant="outline"
        className={cn(WIDE, "px-3")}
        disabled={tryWriting.isDisabled}
        onClick={tryWriting.onWrite}
      >
        {tryWriting.label}
      </Button>
    ) : null;

  return (
    <div
      ref={isAnswer ? keepFocus : undefined}
      tabIndex={-1}
      className="flex flex-col gap-1.5 text-start outline-none"
    >
      <p
        role={isAnswer ? "alert" : undefined}
        // The switch says it on screen, until a try failed: every line here
        // moves buttons down.
        className={
          need === "cloudOff" && !isAnswer
            ? "sr-only"
            : "text-xs font-medium text-balance"
        }
      >
        {/* A try that found nothing must not look like nothing happened. */}
        {isAnswer && (need === "connect" || need === "signIn")
          ? `${t("ai.none")} `
          : null}
        {t(AI_NEED_TEXT[need])}
        {link ? (
          <>
            {" "}
            <a
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={need === "freeUsed" ? () => markCheckout() : undefined}
              className="underline underline-offset-2"
            >
              {t(link.text)}
            </a>
          </>
        ) : null}
      </p>
      {need === "cloudOff" ? (
        <>
          <CloudConsent
            onTurnedOn={() => {
              // The switch goes away: keep the keyboard on this screen.
              document
                .querySelector<HTMLElement>(".yovlo-screen")
                ?.focus({ preventScroll: true });
              onReady?.();
            }}
          />
          {write}
        </>
      ) : (
        // Side by side: a second row would push the buttons below out of view.
        <div className={cn("grid gap-2", write && "grid-cols-2")}>
          {need === "paymentDue" ? (
            <a
              href={BILLING_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                buttonVariants({ size: "lg" }),
                WIDE,
                "px-3 text-center",
              )}
            >
              {t("account.manage")}
            </a>
          ) : (
            <Button
              size="lg"
              className={cn(WIDE, "px-3")}
              onClick={() => nav.open({ screen: "settings", tab: "app" })}
            >
              {write ? null : <Icons.Sparkles />} {t("ai.connect")}
            </Button>
          )}
          {write}
        </div>
      )}
    </div>
  );
};

/** How many free drafts are left, where the next one would take one. */
export const FreeDraftsLeft = () => {
  const { t } = useT();
  const { freeDrafts } = useAiNeed();
  return freeDrafts === null ? null : (
    <p className="text-muted-foreground text-center text-xs">
      {t("ai.freeLeft", { count: freeDrafts })}
    </p>
  );
};

/**
 * Why a draft failed: the cause when an AI is set up (or it names its own fix),
 * else what to do next. `hasNotice`: this screen already shows the notice.
 */
export const DraftProblem = ({
  id,
  failed,
  hasNotice = false,
  onReady,
}: {
  id?: string;
  failed: DraftErrorKey | null;
  hasNotice?: boolean;
  onReady: () => void;
}) => {
  const { t } = useT();
  const needsAi = useNeedsAi(failed);
  if (!failed) return null;
  if (needsAi)
    return hasNotice ? null : <AiNotice isAnswer onReady={onReady} />;
  return (
    <p id={id} role="alert" className="text-destructive text-xs">
      {t(failed)}
    </p>
  );
};
