import { useEffect, useState } from "react";

import { Icons } from "@workspace/ui-web/icons";

import { useYovloFlags } from "~/modules/yovlo/lib/flags";
import { useT, useTinderChanged } from "~/modules/yovlo/lib/hooks";

/**
 * Longer than the canary's own check: a pause it is about to lift (left over
 * from an earlier page or tab) never flashes. Auto itself stops at once.
 */
const SHOW_AFTER_MS = 8000;

/** True once `on` has held for `ms` without a break. */
const useLasting = (on: boolean, ms: number) => {
  const [hasLasted, setHasLasted] = useState(false);
  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => setHasLasted(true), ms);
    return () => {
      clearTimeout(timer);
      setHasLasted(false);
    };
  }, [on, ms]);
  return on && hasLasted;
};

/**
 * Auto is paused for the user, not by them: Tinder's markup changed (DOM
 * canary) or the remote automation kill switch is off. Drafts still work.
 */
export const AutoPausedBanner = () => {
  const { t } = useT();
  const { automation } = useYovloFlags();
  const changed = useLasting(Boolean(useTinderChanged()), SHOW_AFTER_MS);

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
              {t(
                automation
                  ? "status.autoPausedDesc"
                  : "status.autoDisabledDesc",
              )}
            </span>
          </span>
        </div>
      )}
    </div>
  );
};
