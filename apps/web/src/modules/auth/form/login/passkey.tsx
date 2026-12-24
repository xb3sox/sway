"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { AuthProvider } from "@workspace/auth";
import { PASSKEY_ERROR_CODES } from "@workspace/auth/client/web";
import { useTranslation } from "@workspace/i18n";
import { Badge } from "@workspace/ui-web/badge";
import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";
import { Spinner } from "@workspace/ui-web/spinner";

import { pathsConfig } from "~/config/paths";
import { authClient } from "~/lib/auth/client";
import { FormError } from "~/lib/query/failure-text";
import { useFormMutation } from "~/lib/query/use-form-mutation";

import { auth } from "../../lib/api";

interface PasskeyLoginProps {
  readonly redirectTo?: string;
}

export const PasskeyLogin = ({
  redirectTo = pathsConfig.dashboard.user.index,
}: PasskeyLoginProps) => {
  const router = useRouter();
  const { t } = useTranslation(["auth", "common"]);

  const queryClient = useQueryClient();

  const {
    mutate: signInWithPasskey,
    isPending,
    error,
  } = useFormMutation({
    ...auth.mutations.signIn.passkey,
    onSuccess: () => {
      router.replace(redirectTo);
    },
  });

  const { mutate: signInWithAutoFill } = useMutation({
    ...auth.mutations.signIn.passkey,
    onSuccess: () => {
      router.replace(redirectTo);
    },
    onError: (error, ...args) => {
      if (isCancelled(error)) {
        return;
      }

      queryClient.getDefaultOptions().mutations?.onError?.(error, ...args);
    },
  });

  useEffect(() => {
    signInWithAutoFill({ autoFill: true });
  }, [signInWithAutoFill]);

  return (
    <>
      <Button
        variant="outline"
        className="relative gap-2"
        size="lg"
        onClick={() => signInWithPasskey(undefined)}
        disabled={isPending}
      >
        {isPending ? (
          <Spinner className="size-4" />
        ) : (
          <>
            <Icons.Key className="size-4" />
            {t("login.passkey.cta")}
          </>
        )}

        {authClient.isLastUsedLoginMethod(AuthProvider.PASSKEY) && (
          <Badge className="absolute -end-4 top-0 z-10 -translate-y-1/2 shadow-sm">
            {t("lastUsed")}
          </Badge>
        )}
      </Button>
      {!isCancelled(error) && <FormError error={error} />}
    </>
  );
};

/** They closed the prompt themselves. */
const isCancelled = (error: Error | null) =>
  error?.message === PASSKEY_ERROR_CODES.AUTH_CANCELLED.message;
