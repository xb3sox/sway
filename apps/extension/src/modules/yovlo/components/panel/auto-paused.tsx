import { useEffect, useState } from "react";

import { Button } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";

import { HIT } from "~/modules/yovlo/components/panel/kit";
import { useYovloFlags } from "~/modules/yovlo/lib/flags";
import {
  useCopilotNotice,
  useSavedSettings,
  useT,
  useTinderChanged,
} from "~/modules/yovlo/lib/hooks";
import { hasAuto, storage } from "~/modules/yovlo/lib/storage";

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
  const { automation, region } = useYovloFlags();
  const isOff = region && !automation;
  const changed = useLasting(Boolean(useTinderChanged()), SHOW_AFTER_MS);

  return (
    // Always mounted, so screen readers announce the text when it appears.
    <div role="status">
      {!isOff && !changed ? null : (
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
              {t(isOff ? "status.autoDisabledDesc" : "status.autoPausedDesc")}
            </span>
          </span>
        </div>
      )}
    </div>
  );
};

/** Autopilot was on, but is not offered here: one line says why. */
export const CopilotOnlyNotice = () => {
  const { t } = useT();
  const { region } = useYovloFlags();
  const wasMoved = useCopilotNotice();
  const { actions } = useSavedSettings();
  // Lasting: no flash while the first answer is on its way.
  const isShown = useLasting(
    !region && (wasMoved || hasAuto(actions)),
    SHOW_AFTER_MS,
  );

  return (
    <div role="status">
      {isShown ? (
        <div className="bg-card mb-3 flex items-start gap-2 rounded-xl border p-3">
          <Icons.Info aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0 flex-1 text-sm">{t("mode.region")}</span>
          {wasMoved ? (
            <Button
              size="icon-sm"
              variant="ghost"
              className={HIT}
              aria-label={t("account.dismiss")}
              onClick={() => void storage.setCopilotNotice(false)}
            >
              <Icons.X />
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};
