import { useState } from "react";

import { cn } from "@workspace/ui";
import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { Message, sendMessage } from "~/lib/messaging";
import { draftFor } from "~/modules/yovlo/lib/ai";
import { useT } from "~/modules/yovlo/lib/hooks";
import { draftErrorKey } from "~/modules/yovlo/lib/llm";

import { DraftProblem, FreeDraftsLeft } from "./ai-notice";
import { Card, HIT, RadioGroup } from "./kit";
import { tinderTab } from "./shared";

import type { CardInfoReply } from "~/lib/messaging";
import type { DraftErrorKey } from "~/modules/yovlo/lib/llm";

type State =
  | { step: "idle" }
  | { step: "busy" }
  | { step: "noCard" }
  | { step: "noAi"; failed: DraftErrorKey }
  | { step: "ready"; name: string; options: string[]; picked: string }
  | {
      step: "filled" | "notOpen" | "copied";
      name: string;
      options: string[];
      picked: string;
    };

/**
 * Tinder's First Impressions (a message before you match): YOVLO writes the
 * opener for the card on screen and fills Tinder's box. Sending, and any
 * cost Tinder asks for, stays the user's own tap.
 */
export const FirstImpression = () => {
  const { t } = useT();
  const [state, setState] = useState<State>({ step: "idle" });

  const write = async () => {
    setState({ step: "busy" });
    const tab = await tinderTab();
    const card: CardInfoReply | null =
      tab?.id === undefined
        ? null
        : await sendMessage(Message.CARD_INFO, undefined, tab.id).catch(
            () => null,
          );
    if (!card?.text) return setState({ step: "noCard" });
    const name = card.name ?? t("impression.them");
    const now = Date.now();
    const result = await draftFor(
      {
        matchId: "first-impression",
        name,
        messages: [],
        updatedAt: now,
        insight: {
          summary: profileOf(card.text),
          interests: [],
          vibe: "",
          dateIdeas: [],
          redFlags: [],
          at: now,
        },
      },
      "auto",
      undefined,
      true,
    ).catch(() => ({ text: "", options: [], error: undefined }));
    const options = [
      ...new Set([result.text, ...(result.options ?? [])].filter(Boolean)),
    ];
    if (!options.length)
      return setState({ step: "noAi", failed: draftErrorKey(result.error) });
    setState({ step: "ready", name, options, picked: options[0]! });
  };

  const fill = async (picked: string) => {
    if (!("options" in state)) return;
    const tab = await tinderTab();
    const ok =
      tab?.id !== undefined &&
      (await sendMessage(Message.FILL_IMPRESSION, picked, tab.id).catch(
        () => false,
      ));
    setState({ ...state, picked, step: ok ? "filled" : "notOpen" });
  };

  const copy = async (picked: string) => {
    if (!("options" in state)) return;
    await navigator.clipboard.writeText(picked).catch(() => undefined);
    setState({ ...state, picked, step: "copied" });
  };

  return (
    <Card className="flex flex-col gap-3">
      <span className="-mb-2 flex items-center gap-2 text-sm font-medium">
        <Icons.MessageCircle className="text-primary size-4" aria-hidden />
        {t("impression.title")}
      </span>
      <p className="text-muted-foreground text-xs">{t("impression.desc")}</p>
      {"options" in state ? (
        <>
          <RadioGroup
            label={t("impression.title")}
            className="flex flex-col gap-1.5"
          >
            {state.options.map((option) => (
              <button
                key={option}
                type="button"
                dir="auto"
                role="radio"
                aria-checked={state.picked === option}
                onClick={() =>
                  setState({ ...state, picked: option, step: "ready" })
                }
                className={cn(
                  "rounded-lg border px-3 py-2 text-start text-sm transition-colors",
                  state.picked === option
                    ? "border-primary bg-primary text-primary-foreground"
                    : "hover:border-primary/60",
                )}
              >
                {option}
              </button>
            ))}
          </RadioGroup>
          <div className="flex gap-2">
            <Button
              className={cn(HIT, "h-10 flex-1")}
              onClick={() => void fill(state.picked)}
            >
              <Icons.SendHorizontal className="rtl:rotate-180" />{" "}
              {t("impression.fill")}
            </Button>
            <Button
              variant="outline"
              size="icon"
              className={cn(HIT, "size-10")}
              aria-label={t("impression.copy")}
              title={t("impression.copy")}
              onClick={() => void copy(state.picked)}
            >
              <Icons.Copy />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className={cn(HIT, "size-10")}
              aria-label={t("chat.redo")}
              title={t("chat.redo")}
              onClick={() => void write()}
            >
              <Icons.RefreshCw />
            </Button>
          </div>
        </>
      ) : (
        <Button
          variant="secondary"
          className={HIT}
          disabled={state.step === "busy"}
          onClick={() => void write()}
        >
          {state.step === "busy" ? (
            <Icons.Loader2 className="animate-spin" />
          ) : (
            <Icons.Sparkles />
          )}
          {state.step === "busy" ? t("chat.writing") : t("impression.write")}
        </Button>
      )}
      <FreeDraftsLeft />
      <p role="status" className="text-muted-foreground text-xs empty:-mt-3">
        {state.step === "noCard"
          ? t("impression.noCard")
          : state.step === "filled"
            ? t("impression.filled")
            : state.step === "notOpen"
              ? t("impression.notOpen")
              : state.step === "copied"
                ? t("impression.copied")
                : null}
      </p>
      <DraftProblem
        failed={state.step === "noAi" ? state.failed : null}
        onReady={() => setState({ step: "idle" })}
      />
    </Card>
  );
};

/** The card's profile lines, without Tinder's buttons and status words. */
const profileOf = (text: string) =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(
      (l) =>
        l &&
        !/^(recently active|open profile|nope|like|super like|first impressions|back|verified!?)$/i.test(
          l,
        ),
    )
    .join(" · ")
    .slice(0, 1200);
