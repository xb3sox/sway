import { PREMIUM_TRIAL_DAYS } from "@workspace/billing";
import { cn } from "@workspace/ui";
import { Button, buttonVariants } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";
import { Skeleton } from "@workspace/ui-web/skeleton";

import { appConfig } from "~/config/app";
import { useSignOut } from "~/modules/user/use-sign-out";
import { Card, HIT, Pill } from "~/modules/yovlo/components/panel/kit";
import { useAccount } from "~/modules/yovlo/lib/account";
import { useCloudConsent, useT } from "~/modules/yovlo/lib/hooks";
import { syncStatus, useSyncFailed } from "~/modules/yovlo/lib/sync-status";

/** Optional account: YOVLO works signed out; signing in unlocks paid extras. */
export const AccountCard = () => {
  const { t } = useT();
  const {
    user,
    cloudAi,
    plusOnSale,
    hasOpenSubscription,
    isPending,
    watchCheckout,
  } = useAccount();
  const consent = useCloudConsent();
  const signOut = useSignOut();

  if (isPending) {
    return <Skeleton className="h-20 w-full rounded-xl" />;
  }

  if (!user) {
    return (
      <Card className="flex flex-col gap-3">
        <span className="text-muted-foreground text-xs">
          {t("account.signedOutDesc")}
        </span>
        <a
          href={`${appConfig.url}/auth/login`}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(buttonVariants({ variant: "outline" }), HIT)}
        >
          <Icons.LogIn className="rtl:rotate-180" /> {t("account.signIn")}
        </a>
      </Card>
    );
  }

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-medium" title={user.name}>
            {user.name}
          </span>
          <span
            dir="ltr"
            title={user.email}
            className="text-muted-foreground truncate text-start text-xs"
          >
            {user.email}
          </span>
        </span>
        <Pill tone={cloudAi ? "primary" : "muted"}>
          {cloudAi ? t("account.pro") : t("account.free")}
        </Pill>
      </div>
      {cloudAi || hasOpenSubscription ? (
        <>
          {cloudAi ? (
            <span className="text-muted-foreground text-xs">
              {consent === user.id
                ? t("account.cloudOn")
                : t("account.cloudOff")}
            </span>
          ) : null}
          <a
            href={BILLING_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            <Icons.CreditCard /> {t("account.manage")}
          </a>
        </>
      ) : plusOnSale ? (
        <UpgradeBody onUpgrade={watchCheckout} />
      ) : null}
      <SyncFailedNote userId={user.id} />
      <Button
        variant="ghost"
        size="sm"
        className={HIT}
        disabled={signOut.isPending}
        onClick={() => signOut.mutate()}
      >
        <Icons.LogOut className="rtl:rotate-180" /> {t("account.signOut")}
      </Button>
    </Card>
  );
};

/** A short note with Retry when the last cloud sync didn't go through. */
const SyncFailedNote = ({ userId }: { userId: string }) => {
  const { t } = useT();
  if (!useSyncFailed(userId)) return null;
  return (
    <div
      role="status"
      className="bg-muted/50 flex flex-wrap items-center justify-between gap-2 rounded-lg p-2"
    >
      <span className="text-muted-foreground min-w-40 flex-1 text-xs">
        {t("account.syncFailed")}
      </span>
      <Button
        variant="outline"
        size="sm"
        className={HIT}
        onClick={syncStatus.retry}
      >
        <Icons.RefreshCw /> {t("account.syncRetry")}
      </Button>
    </div>
  );
};

/**
 * Shown where YOVLO Cloud is picked without Premium, once Plus is on sale:
 * what it adds and the Upgrade button. Watching the checkout lets the panel pick the plan up.
 */
export const UpgradePrompt = () => {
  const { cloudAi, plusOnSale, hasOpenSubscription, isPending, watchCheckout } =
    useAccount();
  if (isPending || cloudAi || hasOpenSubscription || !plusOnSale) return null;
  return (
    <div className="bg-muted/50 flex flex-col gap-2 rounded-lg p-3">
      <UpgradeBody onUpgrade={watchCheckout} />
    </div>
  );
};

const BILLING_URL = `${appConfig.url}/dashboard/settings/billing`;

const UpgradeBody = ({ onUpgrade }: { onUpgrade: () => void }) => {
  const { t } = useT();
  return (
    <>
      <span className="text-muted-foreground text-xs">
        {t("account.plusPerks", {
          monthDays: PREMIUM_TRIAL_DAYS.month,
          yearDays: PREMIUM_TRIAL_DAYS.year,
        })}
      </span>
      <a
        href={`${appConfig.url}/pricing`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onUpgrade}
        className={cn(buttonVariants({ size: "sm" }))}
      >
        <Icons.Sparkles /> {t("account.upgrade")}
      </a>
    </>
  );
};
