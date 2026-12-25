"use client";

import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { memo } from "react";
import { Controller, useForm } from "react-hook-form";

import { updatePasswordSchema } from "@workspace/auth";
import { useTranslation } from "@workspace/i18n";
import { Field, FieldError, FieldLabel } from "@workspace/ui-web/field";
import { PasswordInput } from "@workspace/ui-web/input";
import { Spinner } from "@workspace/ui-web/spinner";

import { pathsConfig } from "~/config/paths";
import { SubmitButton } from "~/modules/common/submit-button";
import { useEarlyInput } from "~/modules/common/use-early-input";
import { onPromise } from "~/utils";

import { auth } from "../../lib/api";

interface UpdatePasswordFormProps {
  readonly token?: string;
}

export const UpdatePasswordForm = memo<UpdatePasswordFormProps>(({ token }) => {
  const { t } = useTranslation("auth");
  const router = useRouter();
  const form = useForm({
    resolver: standardSchemaResolver(updatePasswordSchema),
    defaultValues: {
      password: "",
    },
  });
  const { ref, isReady } = useEarlyInput(form);

  const resetPassword = useMutation({
    ...auth.mutations.password.reset,
    onSuccess: () => {
      router.replace(pathsConfig.auth.login);
    },
  });

  return (
    <form
      ref={ref}
      method="post"
      id="update-password-form"
      onSubmit={onPromise(
        form.handleSubmit((data) =>
          resetPassword.mutateAsync({
            newPassword: data.password,
            token,
          }),
        ),
      )}
      className="space-y-6"
    >
      <Controller
        name="password"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="update-password-password">
              {t("password")}
            </FieldLabel>
            <PasswordInput
              {...field}
              id="update-password-password"
              autoComplete="new-password"
              required
              aria-invalid={fieldState.invalid}
              disabled={form.formState.isSubmitting}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      <SubmitButton
        className="w-full"
        size="lg"
        isReady={isReady}
        disabled={form.formState.isSubmitting}
      >
        {form.formState.isSubmitting ? (
          <Spinner />
        ) : (
          t("account.password.update.cta")
        )}
      </SubmitButton>
    </form>
  );
});

UpdatePasswordForm.displayName = "UpdatePasswordForm";
