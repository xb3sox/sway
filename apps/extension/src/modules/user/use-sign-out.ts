import { useMutation } from "@tanstack/react-query";

import { logger } from "@workspace/shared/logger";
import { toast } from "@workspace/ui-web/toast";

import { authClient } from "~/lib/auth";
import { useT } from "~/modules/yovlo/lib/hooks";

/** Signs out; a failure says so in the user's language (they stay signed in). */
export const useSignOut = () => {
  const { t } = useT();
  return useMutation({
    mutationKey: ["auth", "signOut"],
    mutationFn: () => authClient.signOut(),
    // Offline, fail and say so instead of waiting for a connection.
    networkMode: "always",
    onError: (error) => {
      logger.warn("[auth] sign out failed", error);
      toast.add({
        title: t("account.signOutFailed"),
        type: "error",
      });
    },
  });
};
