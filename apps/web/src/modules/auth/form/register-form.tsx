"use client";

import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { useSearchParams } from "next/navigation";
import { memo } from "react";
import { Controller, useForm } from "react-hook-form";

import { generateName, registerSchema } from "@workspace/auth";
import { Trans, useTranslation } from "@workspace/i18n";
import { Button } from "@workspace/ui-web/button";
import { Field, FieldError, FieldLabel } from "@workspace/ui-web/field";
import { Icons } from "@workspace/ui-web/icons";
import { Input, PasswordInput } from "@workspace/ui-web/input";
import { Spinner } from "@workspace/ui-web/spinner";

import { pathsConfig } from "~/config/paths";
import { FormError } from "~/lib/query/failure-text";
import { useFormMutation } from "~/lib/query/use-form-mutation";
import { SubmitButton } from "~/modules/common/submit-button";
import { TurboLink } from "~/modules/common/turbo-link";
import { useEarlyInput } from "~/modules/common/use-early-input";
import { onPromise } from "~/utils";

import { auth } from "../lib/api";
import { EmailHint } from "./email-hint";

interface RegisterFormProps {
  readonly redirectTo?: string;
  readonly email?: string;
}

export const RegisterForm = memo<RegisterFormProps>(
  ({ redirectTo = pathsConfig.dashboard.user.index, email }) => {
    const { t } = useTranslation(["common", "auth"]);

    const form = useForm({
      resolver: standardSchemaResolver(registerSchema),
      defaultValues: {
        email: email ?? "",
        password: "",
      },
    });
    const { ref, isReady } = useEarlyInput(form);

    const signUp = useFormMutation(auth.mutations.signUp.email);

    return form.formState.isSubmitSuccessful ? (
      <CheckInbox email={form.getValues("email")} redirectTo={redirectTo} />
    ) : (
      <form
        ref={ref}
        method="post"
        id="register-form"
        onSubmit={onPromise(
          form.handleSubmit((data) =>
            signUp.mutateAsync({
              ...data,
              name: generateName(data.email),
              callbackURL: redirectTo,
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
              <FieldLabel htmlFor="register-email">{t("email")}</FieldLabel>
              <Input
                {...field}
                id="register-email"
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

        <Controller
          name="password"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="register-password">
                {t("password")}
              </FieldLabel>
              <PasswordInput
                {...field}
                id="register-password"
                autoComplete="new-password"
                required
                aria-invalid={fieldState.invalid}
                disabled={form.formState.isSubmitting}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <FormError error={signUp.error} />

        <SubmitButton
          className="w-full"
          size="lg"
          isReady={isReady}
          disabled={form.formState.isSubmitting}
        >
          {form.formState.isSubmitting ? <Spinner /> : t("register.cta")}
        </SubmitButton>

        <p className="text-muted-foreground text-center text-sm text-pretty">
          <Trans
            t={t}
            i18nKey="auth:register.adultsOnly"
            components={{
              terms: <LegalLink slug="terms-and-conditions" />,
              privacy: <LegalLink slug="privacy-policy" />,
            }}
          />
        </p>
      </form>
    );
  },
);

RegisterForm.displayName = "RegisterForm";

interface LegalLinkProps {
  readonly slug: string;
  readonly children?: React.ReactNode;
}

const LegalLink = ({ slug, children }: LegalLinkProps) => (
  <TurboLink
    href={pathsConfig.marketing.legal(slug)}
    className="text-foreground hover:text-primary font-medium underline underline-offset-4"
  >
    {children}
  </TurboLink>
);

interface CheckInboxProps {
  readonly email: string;
  readonly redirectTo: string;
}

/** Worded the same whether or not the email already had an account. */
const CheckInbox = ({ email, redirectTo }: CheckInboxProps) => {
  const { t } = useTranslation("auth");
  const resend = useFormMutation(auth.mutations.email.sendVerification);

  return (
    <div
      className="step-fade-in my-6 flex flex-col items-center justify-center gap-4 text-center"
      key="success"
    >
      <Icons.CheckCircle2
        className="text-success h-20 w-20"
        strokeWidth={1.2}
      />
      <h2 className="text-2xl font-semibold tracking-tight">
        {t("register.success.title")}
      </h2>
      <p className="font-medium break-all" dir="ltr">
        {email}
      </p>
      <p className="text-balance">{t("register.success.description")}</p>

      <div className="text-muted-foreground flex flex-col items-center gap-2 text-sm">
        <p role="status">
          {resend.isSuccess
            ? t("register.success.resent")
            : t("register.success.missing")}
        </p>
        <FormError error={resend.error} />
        <EmailHint />
        {!resend.isSuccess && (
          <Button
            type="button"
            variant="outline"
            onClick={() => resend.mutate({ email, callbackURL: redirectTo })}
            disabled={resend.isPending}
          >
            {resend.isPending ? <Spinner /> : t("register.success.resend")}
          </Button>
        )}
        <TurboLink
          href={pathsConfig.auth.forgotPassword}
          className="hover:text-primary inline-flex min-h-11 items-center font-medium underline underline-offset-4"
        >
          {t("account.password.forgot.label")}
        </TurboLink>
      </div>
    </div>
  );
};

export const RegisterCta = () => {
  const { t } = useTranslation("auth");
  const searchParams = useSearchParams();

  return (
    <div className="flex items-center justify-center pt-2">
      <div className="text-muted-foreground flex flex-wrap items-center justify-center text-sm">
        {t("login.noAccount")}
        <TurboLink
          href={
            searchParams.size > 0
              ? `${pathsConfig.auth.register}?${searchParams.toString()}`
              : pathsConfig.auth.register
          }
          className="text-foreground hover:text-primary inline-flex min-h-11 items-center ps-2 font-medium underline underline-offset-4"
        >
          {t("register.cta")}
        </TurboLink>
      </div>
    </div>
  );
};
