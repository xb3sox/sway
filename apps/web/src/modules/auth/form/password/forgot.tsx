"use client";

import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { Controller, useForm } from "react-hook-form";

import { forgotPasswordSchema } from "@workspace/auth";
import { useTranslation } from "@workspace/i18n";
import { Field, FieldError, FieldLabel } from "@workspace/ui-web/field";
import { Icons } from "@workspace/ui-web/icons";
import { Input } from "@workspace/ui-web/input";
import { Spinner } from "@workspace/ui-web/spinner";

import { pathsConfig } from "~/config/paths";
import { FormError } from "~/lib/query/failure-text";
import { useFormMutation } from "~/lib/query/use-form-mutation";
import { SubmitButton } from "~/modules/common/submit-button";
import { TurboLink } from "~/modules/common/turbo-link";
import { useEarlyInput } from "~/modules/common/use-early-input";
import { onPromise } from "~/utils";

import { auth } from "../../lib/api";
import { EmailHint } from "../email-hint";

export const ForgotPasswordForm = () => {
  const { t } = useTranslation(["common", "auth"]);
  const form = useForm({
    resolver: standardSchemaResolver(forgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  });
  const { ref, isReady } = useEarlyInput(form);

  const forgetPassword = useFormMutation({
    ...auth.mutations.password.forget,
    onSuccess: () => {
      form.reset();
    },
  });

  return form.formState.isSubmitSuccessful ? (
    <div
      className="step-fade-in mt-6 flex flex-col items-center justify-center gap-4"
      key="success"
    >
      <Icons.CheckCircle2
        className="text-success h-20 w-20"
        strokeWidth={1.2}
      />
      <h2 className="text-center text-2xl font-semibold tracking-tight">
        {t("account.password.forgot.success.title")}
      </h2>
      <p className="max-w-sm text-center text-balance">
        {t("account.password.forgot.success.description")}
      </p>
      <EmailHint />
      <TurboLink
        href={pathsConfig.auth.login}
        className="text-muted-foreground hover:text-primary -mt-1 text-sm font-medium underline underline-offset-4"
      >
        {t("login.cta")}
      </TurboLink>
    </div>
  ) : (
    <form
      ref={ref}
      method="post"
      id="forgot-password-form"
      onSubmit={onPromise(
        form.handleSubmit((data) =>
          forgetPassword.mutateAsync({
            ...data,
            redirectTo: pathsConfig.auth.updatePassword,
          }),
        ),
      )}
      className="space-y-6"
      key="idle"
    >
      <Controller
        name="email"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="forgot-password-email">
              {t("email")}
            </FieldLabel>
            <Input
              {...field}
              id="forgot-password-email"
              type="email"
              autoComplete="email"
              inputMode="email"
              spellCheck={false}
              required
              aria-invalid={fieldState.invalid}
              disabled={form.formState.isSubmitting}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      <FormError error={forgetPassword.error} />

      <SubmitButton
        className="w-full"
        size="lg"
        isReady={isReady}
        disabled={form.formState.isSubmitting}
      >
        {form.formState.isSubmitting ? (
          <Spinner />
        ) : (
          t("account.password.forgot.cta")
        )}
      </SubmitButton>

      <div className="flex items-center justify-center pt-2">
        <TurboLink
          href={pathsConfig.auth.login}
          className="text-muted-foreground hover:text-primary inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4"
        >
          {t("account.password.forgot.back")}
        </TurboLink>
      </div>
    </form>
  );
};
