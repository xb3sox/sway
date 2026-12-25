"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { AuthProvider } from "@workspace/auth";
import { useTranslation } from "@workspace/i18n";
import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";
import { Spinner } from "@workspace/ui-web/spinner";

import { pathsConfig } from "~/config/paths";
import { FormError } from "~/lib/query/failure-text";
import { useFormMutation } from "~/lib/query/use-form-mutation";

import { auth } from "../../lib/api";
import { isPasskeyCancelled } from "../../lib/error";
import { LastUsedBadge } from "../last-used-badge";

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
      if (isPasskeyCancelled(error)) {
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

        <LastUsedBadge method={AuthProvider.PASSKEY} />
      </Button>
      {!isPasskeyCancelled(error) && <FormError error={error} />}
    </>
  );
};
