import { Icons } from "@workspace/ui-web/icons";

import { useYovloFlags } from "~/modules/yovlo/lib/flags";
import { useT, useTinderChanged } from "~/modules/yovlo/lib/hooks";

/**
 * Auto is paused for the user, not by them: Tinder's markup changed (DOM
 * canary) or the remote automation kill switch is off. Drafts still work.
 */
export const AutoPausedBanner = () => {
  const { t } = useT();
  const { automation } = useYovloFlags();
  const changed = useTinderChanged();

  return (
    // Always mounted, so screen readers announce the text when it appears.
    <div role="status">
      {automation && !changed ? null : (
        <div className="border-destructive/40 bg-card mb-3 flex items-start gap-3 rounded-xl border p-3">
          <span
            aria-hidden
            className="bg-destructive/15 text-destructive flex size-9 shrink-0 items-center justify-center rounded-full"
          >
            <Icons.TriangleAlert className="size-4" />
          </span>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-sm font-semibold">
              {t("status.autoPausedTitle")}
            </span>
            <span className="text-muted-foreground text-xs">
              {t("status.autoPausedDesc")}
            </span>
          </span>
        </div>
      )}
    </div>
  );
};
