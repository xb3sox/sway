"use client";

import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { Controller, useForm } from "react-hook-form";

import {
  emailSchema,
  generateName,
  getLinkProblemPath,
  LinkKind,
} from "@workspace/auth";
import { useTranslation } from "@workspace/i18n";
import { Button, buttonVariants } from "@workspace/ui-web/button";
import { Field, FieldError, FieldLabel } from "@workspace/ui-web/field";
import { Input } from "@workspace/ui-web/input";
import { Spinner } from "@workspace/ui-web/spinner";
import { toast } from "@workspace/ui-web/toast";

import { pathsConfig } from "~/config/paths";
import { SubmitButton } from "~/modules/common/submit-button";
import { TurboLink } from "~/modules/common/turbo-link";
import { useEarlyInput } from "~/modules/common/use-early-input";
import { user } from "~/modules/user/lib/api";
import { onPromise } from "~/utils";

import { auth } from "../lib/api";
import { getAuthFailure } from "../lib/error";

import type { MutationOptions } from "@tanstack/react-query";
import type { LinkProblem } from "@workspace/auth";

interface SendNewLinkProps extends LinkProblem {
  readonly isSignedIn?: boolean;
}

export const SendNewLink = ({ isSignedIn, ...problem }: SendNewLinkProps) => {
  const { t } = useTranslation("auth");

  if (problem.kind !== LinkKind.DELETE_ACCOUNT) {
    return <SendByEmail {...problem} />;
  }

  // Only the owner may ask for this one, so it needs no email address.
  return isSignedIn ? (
    <SendDeleteLink />
  ) : (
    <div className="flex flex-col gap-4">
      <p className="text-sm">{t("link.signInFirst")}</p>
      <TurboLink
        href={`${pathsConfig.auth.login}?${new URLSearchParams({
          redirectTo: getLinkProblemPath(problem),
        })}`}
        className={buttonVariants({ size: "lg" })}
      >
        {t("link.send")}
      </TurboLink>
    </div>
  );
};

/** Answers the same whether or not the email has an account. */
const SendByEmail = ({
  kind,
  redirectTo = pathsConfig.dashboard.user.index,
}: LinkProblem) => {
  const { t } = useTranslation(["common", "auth"]);
  const onError = useSendError();
  const signIn = useMutation({ ...auth.mutations.signIn.magicLink, onError });
  const reset = useMutation({ ...auth.mutations.password.forget, onError });
  const form = useForm({
    resolver: standardSchemaResolver(emailSchema),
    defaultValues: { email: "" },
  });
  const { ref, isReady } = useEarlyInput(form);

  const confirm = useMutation({
    ...auth.mutations.email.sendVerification,
    onError: (error, ...rest) => {
      // While signed in, the server sends only to that account's own email.
      const { code } = getAuthFailure(error);
      const message =
        code === "EMAIL_MISMATCH"
          ? t("auth:link.otherEmail")
          : code === "EMAIL_ALREADY_VERIFIED"
            ? t("auth:link.reason.done.title")
            : null;
      if (!message) return onError(error, ...rest);
      form.setError("email", { message });
    },
  });

  const send = ({ email }: { email: string }) => {
    switch (kind) {
      case LinkKind.MAGIC_LINK:
        return signIn.mutateAsync({
          email,
          name: generateName(email),
          callbackURL: redirectTo,
          errorCallbackURL: pathsConfig.auth.error,
        });
      case LinkKind.RESET_PASSWORD:
        return reset.mutateAsync({
          email,
          redirectTo: pathsConfig.auth.updatePassword,
        });
      default:
        return confirm.mutateAsync({ email, callbackURL: redirectTo });
    }
  };

  if (form.formState.isSubmitSuccessful) {
    return <Sent>{t("auth:link.sent")}</Sent>;
  }

  return (
    <form
      ref={ref}
      method="post"
      onSubmit={onPromise(form.handleSubmit(send))}
      className="flex flex-col gap-6"
    >
      <Controller
        name="email"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="link-email">{t("common:email")}</FieldLabel>
            <Input
              {...field}
              id="link-email"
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
      <SubmitButton
        size="lg"
        isReady={isReady}
        disabled={form.formState.isSubmitting}
      >
        {form.formState.isSubmitting ? <Spinner /> : t("auth:link.send")}
      </SubmitButton>
    </form>
  );
};

const SendDeleteLink = () => {
  const { t } = useTranslation("auth");
  const onError = useSendError();
  const send = useMutation({ ...user.mutations.delete.user, onError });

  if (send.isSuccess) {
    return <Sent>{t("link.sentToYou")}</Sent>;
  }

  return (
    <Button
      size="lg"
      onClick={() => send.mutate({ callbackURL: pathsConfig.auth.deleted })}
      disabled={send.isPending}
    >
      {send.isPending ? <Spinner /> : t("link.send")}
    </Button>
  );
};

const Sent = ({ children }: { children: React.ReactNode }) => {
  const ref = useRef<HTMLParagraphElement>(null);

  // The button that had the focus is gone.
  useEffect(() => ref.current?.focus(), []);

  return (
    <p ref={ref} role="status" tabIndex={-1} className="outline-none">
      {children}
    </p>
  );
};

/** Says it in our words when someone asks too often. */
const useSendError = () => {
  const { t } = useTranslation("auth");
  const queryClient = useQueryClient();

  return (...[error, ...rest]: Parameters<MutationErrorHandler>) => {
    if (getAuthFailure(error).status === 429) {
      toast.add({ title: t("link.limit"), type: "error" });
      return;
    }
    queryClient.getDefaultOptions().mutations?.onError?.(error, ...rest);
  };
};

type MutationErrorHandler = NonNullable<
  MutationOptions<unknown, Error, unknown>["onError"]
>;
