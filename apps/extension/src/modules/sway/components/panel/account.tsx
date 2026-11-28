import { useMutation } from "@tanstack/react-query";

import { cn } from "@workspace/ui";
import { Button, buttonVariants } from "@workspace/ui-web/button";
import { Icons } from "@workspace/ui-web/icons";
import { Skeleton } from "@workspace/ui-web/skeleton";

import { appConfig } from "~/config/app";
import { authClient } from "~/lib/auth";
import { Card, Pill } from "~/modules/sway/components/panel/kit";
import { useAccount } from "~/modules/sway/lib/account";
import { useCloudConsent, useT } from "~/modules/sway/lib/hooks";

/** Optional account: SWAY works signed out; signing in unlocks paid extras. */
export const AccountCard = () => {
  const { t } = useT();
  const { user, cloudAi, isPending } = useAccount();
  const consent = useCloudConsent();
  const signOut = useMutation({
    mutationKey: ["auth", "signOut"],
    mutationFn: () => authClient.signOut(),
  });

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
          className={cn(buttonVariants({ variant: "outline" }))}
        >
          <Icons.LogIn /> {t("account.signIn")}
        </a>
      </Card>
    );
  }

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-medium">{user.name}</span>
          <span className="text-muted-foreground truncate text-xs">
            {user.email}
          </span>
        </span>
        <Pill tone={cloudAi ? "primary" : "muted"}>
          {cloudAi ? t("account.pro") : t("account.free")}
        </Pill>
      </div>
      {cloudAi ? (
        <span className="text-muted-foreground text-xs">
          {consent === user.id ? t("account.cloudOn") : t("account.cloudOff")}
        </span>
      ) : (
        <>
          <span className="text-muted-foreground text-xs">
            {t("account.plusPerks")}
          </span>
          <a
            href={`${appConfig.url}/pricing`}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants({ size: "sm" }))}
          >
            <Icons.Sparkles /> {t("account.upgrade")}
          </a>
        </>
      )}
      <Button
        variant="ghost"
        size="sm"
        disabled={signOut.isPending}
        onClick={() => signOut.mutate()}
      >
        <Icons.LogOut /> {t("account.signOut")}
      </Button>
    </Card>
  );
};
