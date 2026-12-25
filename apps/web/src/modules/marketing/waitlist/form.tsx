"use client";

import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { useEffect, useId, useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import * as z from "zod";

import { useTranslation } from "@workspace/i18n";
import { Field, FieldError, FieldLabel } from "@workspace/ui-web/field";
import { Icons } from "@workspace/ui-web/icons";
import { Input } from "@workspace/ui-web/input";
import { Spinner } from "@workspace/ui-web/spinner";
import { toast } from "@workspace/ui-web/toast";

import { SubmitButton } from "~/modules/common/submit-button";
import { useEarlyInput } from "~/modules/common/use-early-input";

import { joinWaitlist } from "./submit";

const waitlistFormSchema = z.object({
  email: z.email().max(254),
});

export function WaitlistForm() {
  const { t, i18n } = useTranslation(["marketing", "common"]);
  const inputId = useId();
  const form = useForm({
    resolver: standardSchemaResolver(waitlistFormSchema),
    defaultValues: {
      email: "",
    },
  });
  const { ref, isReady } = useEarlyInput(form);

  const onSubmit = async (data: z.infer<typeof waitlistFormSchema>) => {
    if (!(await joinWaitlist(data.email, i18n.language))) {
      toast.add({
        title: t("waitlist.error.title"),
        description: t("waitlist.error.description"),
        type: "error",
      });
      // Not a successful submit: the form stays usable for a retry.
      form.setError("root", { message: t("waitlist.error.title") });
      form.setFocus("email");
      return;
    }

    toast.add({
      title: t("waitlist.success.title"),
      description: t("waitlist.success.description"),
      type: "success",
    });
  };

  const { isSubmitting, isSubmitSuccessful } = form.formState;
  const statusRef = useRef<HTMLDivElement>(null);

  // The form unmounts on success: keep keyboard focus on the confirmation.
  useEffect(() => {
    if (isSubmitSuccessful) statusRef.current?.focus();
  }, [isSubmitSuccessful]);

  if (isSubmitSuccessful) {
    return (
      <div
        ref={statusRef}
        role="status"
        tabIndex={-1}
        className="flex items-start gap-3 outline-none"
      >
        <span
          aria-hidden
          className="bg-success/15 text-success flex size-10 shrink-0 items-center justify-center rounded-full"
        >
          <Icons.Check className="size-5" />
        </span>
        <div className="flex flex-col gap-1">
          <p className="font-semibold">{t("waitlist.success.title")}</p>
          <p className="text-muted-foreground text-sm text-pretty">
            {t("waitlist.success.description")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <form
      ref={ref}
      method="post"
      onSubmit={form.handleSubmit(onSubmit)}
      className="flex w-full flex-col gap-3"
    >
      <Controller
        name="email"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={inputId}>{t("common:email")}</FieldLabel>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <Input
                {...field}
                id={inputId}
                type="email"
                autoComplete="email"
                inputMode="email"
                spellCheck={false}
                required
                aria-invalid={fieldState.invalid}
                placeholder="you@example.com"
                disabled={isSubmitting}
                className="h-11 min-w-0 sm:flex-1"
              />
              <SubmitButton
                size="lg"
                isReady={isReady}
                disabled={isSubmitting}
                className="relative w-full sm:w-auto"
              >
                <span className={isSubmitting ? "opacity-0" : undefined}>
                  {t("waitlist.submit")}
                </span>
                {isSubmitting ? <Spinner className="absolute size-5" /> : null}
              </SubmitButton>
            </div>
            {fieldState.invalid ? (
              <FieldError errors={[fieldState.error]} />
            ) : null}
            {form.formState.errors.root ? (
              <FieldError>{t("waitlist.error.description")}</FieldError>
            ) : null}
          </Field>
        )}
      />
    </form>
  );
}
