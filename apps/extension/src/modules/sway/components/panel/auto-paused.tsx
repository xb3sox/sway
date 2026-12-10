import { Icons } from "@workspace/ui-web/icons";

import { useSwayFlags } from "~/modules/sway/lib/flags";
import { useT, useTinderChanged } from "~/modules/sway/lib/hooks";

/**
 * Auto is paused for the user, not by them: Tinder's markup changed (DOM
 * canary) or the remote automation kill switch is off. Drafts still work.
 */
export const AutoPausedBanner = () => {
  const { t } = useT();
  const { automation } = useSwayFlags();
  const changed = useTinderChanged();

  return (
    // Always mounted, so screen readers announce the text when it appears.
    <div role="status">
      {automation && !changed ? null : (
        <p className="bg-destructive/10 text-destructive mb-3 flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium">
          <Icons.TriangleAlert className="size-4 shrink-0" aria-hidden />
          {t("status.autoPaused")}
        </p>
      )}
    </div>
  );
};
