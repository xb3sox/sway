"use client";

import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { useRouter } from "next/navigation";
import { memo, useState } from "react";
import { Controller, useForm } from "react-hook-form";

import {
  getLinkReason,
  LinkKind,
  LinkReason,
  updatePasswordSchema,
} from "@workspace/auth";
import { useTranslation } from "@workspace/i18n";
import { Button } from "@workspace/ui-web/button";
import { Field, FieldError, FieldLabel } from "@workspace/ui-web/field";
import { PasswordInput } from "@workspace/ui-web/input";
import { Spinner } from "@workspace/ui-web/spinner";

import { pathsConfig } from "~/config/paths";
import { FormError } from "~/lib/query/failure-text";
import { useFormMutation } from "~/lib/query/use-form-mutation";
import { onPromise } from "~/utils";

import { AuthHeader } from "../../layout/header";
import { auth } from "../../lib/api";
import { getAuthFailure } from "../../lib/error";
import { LinkProblem } from "../../link/link-problem";

interface UpdatePasswordFormProps {
  readonly token: string;
}

export const UpdatePasswordForm = memo<UpdatePasswordFormProps>(({ token }) => {
  const { t } = useTranslation("auth");
  const router = useRouter();
  const [reason, setReason] = useState<LinkReason>();
  const form = useForm({
    resolver: standardSchemaResolver(updatePasswordSchema),
    defaultValues: {
      password: "",
    },
  });

  const resetPassword = useFormMutation({
    ...auth.mutations.password.reset,
    onSuccess: () => {
      router.replace(pathsConfig.auth.login);
    },
    onError: (error) => {
      // Used or expired while this page was open.
      const reason = getLinkReason({
        kind: LinkKind.RESET_PASSWORD,
        ...getAuthFailure(error),
      });
      if (reason === LinkReason.SPENT || reason === LinkReason.BROKEN) {
        setReason(reason);
      }
    },
  });

  if (reason) {
    return <LinkProblem kind={LinkKind.RESET_PASSWORD} reason={reason} />;
  }

  return (
    <>
      <AuthHeader
        title={t("account.password.update.header.title")}
        description={t("account.password.update.header.description")}
      />
      <form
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

        <FormError error={resetPassword.error} />

        <Button
          type="submit"
          className="w-full"
          size="lg"
          disabled={form.formState.isSubmitting}
        >
          {form.formState.isSubmitting ? (
            <Spinner />
          ) : (
            t("account.password.update.cta")
          )}
        </Button>
      </form>
    </>
  );
});

UpdatePasswordForm.displayName = "UpdatePasswordForm";
