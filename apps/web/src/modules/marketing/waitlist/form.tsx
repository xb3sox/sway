"use client";

import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { Controller, useForm } from "react-hook-form";
import * as z from "zod";

import { useTranslation } from "@workspace/i18n";
import { cn } from "@workspace/ui";
import { Button } from "@workspace/ui-web/button";
import { Field, FieldError } from "@workspace/ui-web/field";
import { Input } from "@workspace/ui-web/input";
import { Spinner } from "@workspace/ui-web/spinner";
import { toast } from "@workspace/ui-web/toast";

import { WaitlistResult, joinWaitlist } from "./api";
import { useWaitlistStore } from "./store";

const waitlistFormSchema = z.object({
  email: z.email().max(254),
});

export function WaitlistForm() {
  const { t } = useTranslation("marketing");
  const setEmail = useWaitlistStore((state) => state.setEmail);
  const isJoined = useWaitlistStore((state) => state.email !== null);
  const form = useForm({
    resolver: standardSchemaResolver(waitlistFormSchema),
    defaultValues: {
      email: "",
    },
  });

  const onSubmit = async (data: z.infer<typeof waitlistFormSchema>) => {
    const result = await joinWaitlist(data.email);

    if (result !== WaitlistResult.JOINED) {
      const message = t(
        result === WaitlistResult.RATE_LIMITED
          ? "waitlist.error.rateLimited"
          : "waitlist.error.general",
      );
      form.setError("root", { message });
      toast.add({ title: message, type: "error" });
      return;
    }

    toast.add({
      title: t("waitlist.success.title"),
      description: t("waitlist.success.description"),
      type: "success",
    });

    setEmail(data.email);
  };

  const isLocked = form.formState.isSubmitting || isJoined;

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      className="animate-fade-in flex w-full max-w-md flex-col gap-2 opacity-0 [--animation-delay:200ms] sm:max-w-lg sm:gap-3 md:flex-row md:items-start"
    >
      <Controller
        name="email"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field
            data-invalid={fieldState.invalid}
            className="w-full min-w-0 md:flex-1"
          >
            <Input
              {...field}
              type="email"
              autoComplete="email"
              inputMode="email"
              spellCheck={false}
              required
              aria-invalid={fieldState.invalid}
              placeholder="elon@tesla.com"
              disabled={isLocked}
              className={cn(
                "bg-background/50 h-11 rounded-lg shadow-sm backdrop-blur-md",
                isJoined && "disabled:opacity-100",
              )}
            />
            {fieldState.invalid ? (
              <FieldError errors={[fieldState.error]} />
            ) : null}
            {form.formState.errors.root ? (
              <FieldError errors={[form.formState.errors.root]} />
            ) : null}
          </Field>
        )}
      />

      <Button
        type="submit"
        size="lg"
        disabled={isLocked}
        className={cn(
          "relative h-11 w-full shrink-0 rounded-lg px-6 text-base shadow-lg transition-all md:w-fit",
          isJoined &&
            "bg-success text-success-foreground hover:bg-success/90 disabled:opacity-100",
        )}
      >
        <span
          className={cn(
            "inline-flex items-center transition-opacity",
            form.formState.isSubmitting && "opacity-0",
          )}
        >
          {isJoined ? t("waitlist.success.cta") : t("waitlist.submit")}
        </span>
        <Spinner
          aria-hidden={!form.formState.isSubmitting}
          className={cn(
            "absolute top-1/2 left-1/2 size-5 -translate-x-1/2 -translate-y-1/2 transition-opacity",
            !form.formState.isSubmitting && "opacity-0",
          )}
        />
      </Button>
    </form>
  );
}
