"use client";

import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { useRouter } from "next/navigation";
import { memo, useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { emailOtpLoginSchema, magicLinkLoginSchema } from "@workspace/auth";
import { useTranslation } from "@workspace/i18n";
import { Button } from "@workspace/ui-web/button";
import { Field, FieldLabel, FieldError } from "@workspace/ui-web/field";
import { Input } from "@workspace/ui-web/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@workspace/ui-web/input-otp";
import { Spinner } from "@workspace/ui-web/spinner";

import { pathsConfig } from "~/config/paths";
import { FormError } from "~/lib/query/failure-text";
import { useFormMutation } from "~/lib/query/use-form-mutation";
import { SubmitButton } from "~/modules/common/submit-button";
import { useEarlyInput } from "~/modules/common/use-early-input";
import { onPromise } from "~/utils";

import { auth } from "../../lib/api";
import { EmailHint } from "../email-hint";

interface EmailOtpLoginFormProps {
  readonly redirectTo?: string;
  readonly email?: string;
}

const STEP = {
  REQUEST: "request",
  VERIFY: "verify",
} as const;

type Step = (typeof STEP)[keyof typeof STEP];

export const EmailOtpLoginForm = memo<EmailOtpLoginFormProps>(
  ({ redirectTo = pathsConfig.dashboard.user.index, email: initialEmail }) => {
    const { t } = useTranslation(["common", "auth"]);
    const router = useRouter();
    const [step, setStep] = useState<Step>(STEP.REQUEST);
    const [sentEmail, setSentEmail] = useState("");

    const requestForm = useForm({
      resolver: standardSchemaResolver(magicLinkLoginSchema),
      defaultValues: { email: initialEmail ?? "" },
    });
    const { ref, isReady } = useEarlyInput(requestForm);

    const verifyForm = useForm({
      resolver: standardSchemaResolver(emailOtpLoginSchema),
      defaultValues: { email: sentEmail, otp: "" },
    });

    const sendOtp = useFormMutation(
      auth.mutations.emailOtp.sendVerificationOtp,
    );
    const signIn = useFormMutation(auth.mutations.signIn.emailOtp);

    const handleRequestSubmit = requestForm.handleSubmit((data) => {
      sendOtp.mutate(
        { email: data.email, type: "sign-in" },
        {
          onSuccess: () => {
            setSentEmail(data.email);
            setStep(STEP.VERIFY);
            verifyForm.setValue("email", data.email);
          },
        },
      );
    });

    const handleVerifySubmit = verifyForm.handleSubmit((data) => {
      signIn.mutate(
        {
          email: data.email,
          otp: data.otp,
        },
        {
          onSuccess: () => {
            router.replace(redirectTo);
          },
        },
      );
    });

    const isRequestSubmitting =
      requestForm.formState.isSubmitting || sendOtp.isPending;
    const isVerifySubmitting =
      verifyForm.formState.isSubmitting || signIn.isPending;

    return step === STEP.REQUEST ? (
      <form
        ref={ref}
        method="post"
        key="request"
        id="email-otp-login-form"
        onSubmit={onPromise(handleRequestSubmit)}
        className="space-y-6"
      >
        <Controller
          name="email"
          control={requestForm.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="email-otp-login-email">
                {t("email")}
              </FieldLabel>
              <Input
                {...field}
                type="email"
                autoComplete="email"
                inputMode="email"
                spellCheck={false}
                required
                id="email-otp-login-email"
                aria-invalid={fieldState.invalid}
                disabled={isRequestSubmitting}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <FormError error={sendOtp.error} />

        <SubmitButton
          className="w-full"
          size="lg"
          isReady={isReady}
          disabled={isRequestSubmitting}
        >
          {isRequestSubmitting ? <Spinner /> : t("login.emailOtp.cta")}
        </SubmitButton>
      </form>
    ) : (
      <form
        method="post"
        key="verify"
        id="email-otp-verify-form"
        onSubmit={onPromise(handleVerifySubmit)}
        className="step-fade-in space-y-6"
      >
        <p className="text-muted-foreground text-sm">
          {t("login.emailOtp.sentTo")}{" "}
          <span className="text-foreground font-medium">{sentEmail}</span>
        </p>

        <Controller
          name="otp"
          control={verifyForm.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="email-otp-login-otp" className="sr-only">
                {t("login.emailOtp.otpLabel")}
              </FieldLabel>
              <InputOTP
                {...field}
                autoFocus
                maxLength={6}
                autoComplete="one-time-code"
                aria-invalid={fieldState.invalid}
                disabled={isVerifySubmitting}
                onComplete={handleVerifySubmit}
              >
                <InputOTPGroup id="email-otp-login-otp">
                  {Array.from({ length: 6 }).map((_, index) => (
                    <InputOTPSlot key={index} index={index} />
                  ))}
                </InputOTPGroup>
              </InputOTP>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <input type="hidden" {...verifyForm.register("email")} />

        <FormError error={signIn.error} />

        <Button
          type="submit"
          className="w-full"
          size="lg"
          disabled={isVerifySubmitting}
        >
          {isVerifySubmitting ? <Spinner /> : t("login.cta")}
        </Button>

        <EmailHint />
      </form>
    );
  },
);

EmailOtpLoginForm.displayName = "EmailOtpLoginForm";
