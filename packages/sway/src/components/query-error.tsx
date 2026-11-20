"use client";

import { useTranslation } from "@workspace/i18n";
import { Button } from "@workspace/ui-web/button";

import { EmptyState } from "./empty-state";

/**
 * API-failure state for screen-level queries. Without it a failed request
 * renders exactly like an empty account — a silent lie (QA finding).
 */
export const QueryError = ({ onRetry }: { onRetry: () => void }) => {
  const { t } = useTranslation("sway");

  return (
    <EmptyState
      title={t("errors.offline")}
      action={
        <Button variant="outline" size="sm" onClick={onRetry}>
          {t("errors.retry")}
        </Button>
      }
    />
  );
};
