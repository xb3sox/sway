"use client";

import { useTranslation } from "@workspace/i18n";
import { Badge } from "@workspace/ui-web/badge";

import { authClient } from "~/lib/auth/client";
import { ClientOnly } from "~/modules/common/client-only";

interface LastUsedBadgeProps {
  readonly method: string;
}

/**
 * Marks how this person signed in last time. That is in a cookie the server's
 * page doesn't know, so it appears only after hydration.
 */
export const LastUsedBadge = ({ method }: LastUsedBadgeProps) => (
  <ClientOnly>
    <LastUsed method={method} />
  </ClientOnly>
);

const LastUsed = ({ method }: LastUsedBadgeProps) => {
  const { t } = useTranslation("common");

  if (!authClient.isLastUsedLoginMethod(method)) {
    return null;
  }

  return (
    <Badge className="absolute -end-4 top-0 z-10 -translate-y-1/2 shadow-sm">
      {t("lastUsed")}
    </Badge>
  );
};
