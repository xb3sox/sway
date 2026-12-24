"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { useTranslation } from "@workspace/i18n";
import { Button } from "@workspace/ui-web/button";
import { Spinner } from "@workspace/ui-web/spinner";

import { pathsConfig } from "~/config/paths";

import { auth } from "../lib/api";

interface SwitchAccountProps {
  readonly redirectTo?: string;
}

export const SwitchAccount = ({
  redirectTo = pathsConfig.dashboard.user.index,
}: SwitchAccountProps) => {
  const { t } = useTranslation("auth");
  const router = useRouter();
  const signOut = useMutation({
    ...auth.mutations.signOut,
    onSuccess: () => {
      const params = new URLSearchParams({ redirectTo });
      router.replace(`${pathsConfig.auth.login}?${params}`);
    },
  });

  return (
    <Button
      size="lg"
      onClick={() => signOut.mutate(undefined)}
      disabled={signOut.isPending}
    >
      {signOut.isPending ? <Spinner /> : t("link.switchAccount")}
    </Button>
  );
};
