"use client";

import { useState, useTransition } from "react";

import { useTranslation } from "@workspace/i18n";
import {
  Field,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@workspace/ui-web/field";
import { RadioGroup, RadioGroupItem } from "@workspace/ui-web/radio-group";
import { Spinner } from "@workspace/ui-web/spinner";
import { Textarea } from "@workspace/ui-web/textarea";
import { toast } from "@workspace/ui-web/toast";

import { SubmitButton } from "~/modules/common/submit-button";
import { useEarlyText } from "~/modules/common/use-early-input";

import { sendUninstallFeedback } from "./actions";
import { MAX_FEEDBACK_LENGTH, uninstallReasons } from "./utils/schema";

import type { FeedbackPayload } from "./utils/schema";

export function FeedbackForm() {
  const { t } = useTranslation("marketing");
  const [reason, setReason] = useState<FeedbackPayload["reason"]>();
  const [message, setMessage] = useState("");
  const [isSent, setIsSent] = useState(false);
  const [isPending, startTransition] = useTransition();

  const { ref, isReady } = useEarlyText((name, value) => {
    if (name === "message") setMessage(value);
  });

  const isEmpty = !reason && !message.trim();

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => {
      const { error } = await sendUninstallFeedback({
        reason,
        message: message.trim() || undefined,
      });
      if (error) {
        toast.add({ title: error, type: "error" });
        return;
      }
      setIsSent(true);
    });
  };

  if (isSent) {
    return (
      <p role="status" className="text-muted-foreground text-center">
        {t("goodbye.feedback.thanks")}
      </p>
    );
  }

  return (
    <form
      ref={ref}
      method="post"
      onSubmit={handleSubmit}
      className="flex w-full flex-col gap-6"
    >
      <FieldSet>
        <FieldLegend>{t("goodbye.feedback.reason")}</FieldLegend>
        <RadioGroup
          value={reason ?? null}
          onValueChange={(value) =>
            setReason(uninstallReasons.find((r) => r === value))
          }
          className="flex flex-col gap-3"
        >
          {uninstallReasons.map((value) => (
            <Field key={value} orientation="horizontal">
              <RadioGroupItem
                value={value}
                id={`goodbye-reason-${value}`}
                aria-label={t(`goodbye.feedback.reasons.${value}`)}
              />
              <FieldLabel htmlFor={`goodbye-reason-${value}`}>
                {t(`goodbye.feedback.reasons.${value}`)}
              </FieldLabel>
            </Field>
          ))}
        </RadioGroup>
      </FieldSet>

      <Field>
        <FieldLabel htmlFor="goodbye-message">
          {t("goodbye.feedback.message")}
        </FieldLabel>
        <Textarea
          id="goodbye-message"
          name="message"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder={t("goodbye.feedback.placeholder")}
          maxLength={MAX_FEEDBACK_LENGTH}
        />
      </Field>

      <SubmitButton isReady={isReady} disabled={isEmpty || isPending}>
        {isPending ? (
          <Spinner className="size-5" />
        ) : (
          t("goodbye.feedback.submit")
        )}
      </SubmitButton>
    </form>
  );
}
