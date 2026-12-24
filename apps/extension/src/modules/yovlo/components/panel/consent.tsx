import { useEffect, useId, useState } from "react";
import { storage as browserStorage } from "wxt/utils/storage";

import { Card, SwitchRow } from "~/modules/yovlo/components/panel/kit";
import { useAccount } from "~/modules/yovlo/lib/account";
import {
  useCloudConsent,
  useFreeConsent,
  useT,
} from "~/modules/yovlo/lib/hooks";
import { CONSENT_KEY, storage } from "~/modules/yovlo/lib/storage";

/**
 * Opt-in: YOVLO Cloud drafts, for the signed-in account with a paid plan or
 * free drafts left. Off until turned on, and again when a plan starts: free
 * drafts are only for replies asked for by hand, a plan's also for Autopilot.
 */
export const CloudConsent = ({ onTurnedOn }: { onTurnedOn?: () => void }) => {
  const { t } = useT();
  const { user, cloudAi, freeDrafts, isPending } = useAccount();
  const consent = useCloudConsent();
  const freeConsent = useFreeConsent();
  const isOn =
    !!user && (cloudAi ? consent : (consent ?? freeConsent)) === user.id;
  const isOffered = !!user && (cloudAi || !!freeDrafts);
  // A chat can show it in two places.
  const id = useId();

  return (
    <SwitchRow
      id={id}
      label={t("settings.useCloud")}
      desc={
        cloudAi ? (
          t("settings.useCloudDesc")
        ) : freeDrafts ? (
          <>
            <strong className="text-foreground font-medium">
              {t("ai.freeLeft", { count: freeDrafts })}
            </strong>
            . {t("settings.useCloudFree")}
          </>
        ) : freeDrafts === 0 ? (
          t("ai.freeUsed")
        ) : user && isPending ? null : (
          t(user ? "settings.useCloudPlan" : "settings.useCloudSignIn")
        )
      }
      disabled={!isOffered}
      checked={isOffered && isOn}
      onCheckedChange={(on) => {
        const account = on && user ? user.id : null;
        void storage.setFreeConsent(cloudAi ? null : account);
        if (cloudAi || !on) void storage.setCloudConsent(account);
        if (!on) return;
        // The last failure was without Cloud: it says nothing now.
        void storage.setAiOk(null);
        onTurnedOn?.();
      }}
    />
  );
};

/** One key, defined in storage (also cleared by Delete all data): off until turned on. */
const CONSENT_ITEM = `local:${CONSENT_KEY}` as const;

/**
 * Opt-in: counts and crash reports, linked to the account id once signed in.
 * Never names or chats.
 */
export const UsageConsent = () => {
  const { t } = useT();
  const [on, setOn] = useState(false);

  useEffect(() => {
    void browserStorage
      .getItem<boolean>(CONSENT_ITEM)
      .then((v) => setOn(v === true));
    return browserStorage.watch<boolean>(CONSENT_ITEM, (v) =>
      setOn(v === true),
    );
  }, []);

  return (
    <Card>
      <SwitchRow
        id="usage-consent"
        label={t("settings.usage")}
        desc={t("settings.usageDesc")}
        checked={on}
        onCheckedChange={(value) =>
          void (async () => {
            // Opting in starts counting now: the cutoff is saved before the
            // switch, so a flush that sees consent also sees the cutoff.
            if (value) await storage.setOptedInAt(Date.now());
            await browserStorage.setItem(CONSENT_ITEM, value);
          })()
        }
      />
    </Card>
  );
};
