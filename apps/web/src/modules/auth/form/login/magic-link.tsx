"use client";

import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { memo } from "react";
import { Controller, useForm } from "react-hook-form";

import { generateName, magicLinkLoginSchema } from "@workspace/auth";
import { useTranslation } from "@workspace/i18n";
import { Field, FieldLabel, FieldError } from "@workspace/ui-web/field";
import { Icons } from "@workspace/ui-web/icons";
import { Input } from "@workspace/ui-web/input";
import { Spinner } from "@workspace/ui-web/spinner";

import { pathsConfig } from "~/config/paths";
import { FormError } from "~/lib/query/failure-text";
import { useFormMutation } from "~/lib/query/use-form-mutation";
import { SubmitButton } from "~/modules/common/submit-button";
import { useEarlyInput } from "~/modules/common/use-early-input";
import { onPromise } from "~/utils";

import { auth } from "../../lib/api";
import { EmailHint } from "../email-hint";

interface MagicLinkLoginFormProps {
  readonly redirectTo?: string;
  readonly email?: string;
}

export const MagicLinkLoginForm = memo<MagicLinkLoginFormProps>(
  ({ redirectTo = pathsConfig.dashboard.user.index, email }) => {
    const { t } = useTranslation(["common", "auth"]);

    const form = useForm({
      resolver: standardSchemaResolver(magicLinkLoginSchema),
      defaultValues: {
        email: email ?? "",
      },
    });
    const { ref, isReady } = useEarlyInput(form);

    const signIn = useFormMutation(auth.mutations.signIn.magicLink);

    return form.formState.isSubmitSuccessful ? (
      <div
        className="step-fade-in my-6 flex flex-col items-center justify-center gap-4"
        key="success"
      >
        <Icons.CheckCircle2
          className="text-success h-20 w-20"
          strokeWidth={1.2}
        />
        <h2 className="text-center text-2xl font-semibold tracking-tight">
          {t("login.magicLink.success.title")}
        </h2>
        <p className="max-w-sm text-center text-balance">
          {t("login.magicLink.success.description")}
        </p>
        <EmailHint />
      </div>
    ) : (
      <form
        ref={ref}
        method="post"
        id="magic-link-login-form"
        onSubmit={onPromise(
          form.handleSubmit((data) =>
            signIn.mutateAsync({
              email: data.email,
              name: generateName(data.email),
              callbackURL: redirectTo,
              errorCallbackURL: pathsConfig.auth.error,
            }),
          ),
        )}
        className="space-y-6"
      >
        <Controller
          name="email"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="magic-link-login-email">
                {t("email")}
              </FieldLabel>
              <Input
                {...field}
                type="email"
                autoComplete="email"
                inputMode="email"
                spellCheck={false}
                required
                id="magic-link-login-email"
                aria-invalid={fieldState.invalid}
                disabled={form.formState.isSubmitting}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <FormError error={signIn.error} />

        <SubmitButton
          className="w-full"
          size="lg"
          isReady={isReady}
          disabled={form.formState.isSubmitting}
        >
          {form.formState.isSubmitting ? <Spinner /> : t("login.magicLink.cta")}
        </SubmitButton>
      </form>
    );
  },
);

MagicLinkLoginForm.displayName = "MagicLinkLoginForm";
