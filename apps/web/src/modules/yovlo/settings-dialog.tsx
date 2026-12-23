"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import { BillingReference } from "@workspace/billing";
import { useTranslation } from "@workspace/i18n";
import { Button } from "@workspace/ui-web/button";
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui-web/dialog";
import { Icons } from "@workspace/ui-web/icons";
import { Skeleton } from "@workspace/ui-web/skeleton";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@workspace/ui-web/tabs";

import { authConfig } from "~/config/auth";
import { billing } from "~/modules/billing/lib/api";
import { BillingEmpty } from "~/modules/billing/settings/billing-empty";
import { OrdersList } from "~/modules/billing/settings/orders/list/orders-list";
import { BillingInfo } from "~/modules/billing/settings/portal/billing-info";
import { SubscriptionsList } from "~/modules/billing/settings/subscriptions/list/subscriptions-list";
import { DeleteAccount } from "~/modules/user/settings/general/delete-account";
import { EditAvatar } from "~/modules/user/settings/general/edit-avatar";
import { EditEmail } from "~/modules/user/settings/general/edit-email";
import { EditName } from "~/modules/user/settings/general/edit-name";
import { LanguageSwitcher } from "~/modules/user/settings/general/language-switcher";
import { Accounts } from "~/modules/user/settings/security/accounts";
import { EditPassword } from "~/modules/user/settings/security/edit-password";
import { Passkeys } from "~/modules/user/settings/security/passkeys";
import { Sessions } from "~/modules/user/settings/security/sessions";
import { TwoFactorAuthentication } from "~/modules/user/settings/security/two-factor/two-factor";

import type { User } from "@workspace/auth";
import type { OnDraftChange } from "~/modules/user/settings/draft-state";

function SettingRow({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <details className="group border-b last:border-b-0">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 py-3 marker:hidden [&::-webkit-details-marker]:hidden">
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-semibold">{title}</p>
          {description && (
            <p className="text-muted-foreground text-xs break-words">
              {description}
            </p>
          )}
        </div>
        <Icons.ChevronDown
          className="text-muted-foreground size-4 shrink-0 group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="pb-3">{children}</div>
    </details>
  );
}

export function PersonalSettingsBilling({ user }: { user: User }) {
  const { t } = useTranslation("common");
  const summary = useQuery(billing.queries.summary.get(user.id));
  if (summary.isPending) return <Skeleton className="h-32" />;
  if (summary.isError || !summary.data)
    return (
      <div role="alert" className="space-y-2">
        <p>{t("error.general")}</p>
        <Button variant="outline" onClick={() => void summary.refetch()}>
          {t("tryAgain")}
        </Button>
      </div>
    );
  if (
    summary.data.every(
      (customer) => !customer.subscriptions.length && !customer.orders.length,
    )
  )
    return <BillingEmpty comparePlans />;
  return (
    <div className="grid gap-3">
      <SubscriptionsList
        referenceId={user.id}
        referenceType={BillingReference.USER}
      />
      <OrdersList referenceId={user.id} referenceType={BillingReference.USER} />
      <BillingInfo
        referenceId={user.id}
        referenceType={BillingReference.USER}
      />
    </div>
  );
}

export function PersonalSettingsDialog({
  user,
  onDraftChange,
  dirty,
  saving,
  confirmDiscard,
  onKeepEditing,
  onNavigationAttempt,
  onDiscard,
}: {
  user: User;
  onDraftChange: OnDraftChange;
  dirty: boolean;
  saving: boolean;
  confirmDiscard: boolean;
  onKeepEditing: () => void;
  onNavigationAttempt: (destination: URL) => boolean;
  onDiscard: () => void;
}) {
  const { t } = useTranslation(["common", "auth", "dashboard"]);
  const keepEditing = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (confirmDiscard) keepEditing.current?.focus();
  }, [confirmDiscard]);
  return (
    <DialogContent
      className="max-sm:data-open:zoom-in-100 max-sm:data-closed:zoom-out-100 flex h-dvh max-h-dvh max-w-none flex-col gap-0 overflow-hidden rounded-none p-0 motion-reduce:animate-none motion-reduce:transition-none max-sm:inset-0 max-sm:w-screen max-sm:translate-x-0 max-sm:translate-y-0 sm:h-[min(650px,calc(100dvh-3rem))] sm:max-w-[680px] sm:rounded-2xl"
      showCloseButton={false}
      onClickCapture={(event) => {
        // Intercept same-tab links before Next.js or the browser navigates.
        if (
          event.defaultPrevented ||
          event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey ||
          !(event.target instanceof Element)
        )
          return;
        const link = event.target.closest<HTMLAnchorElement>("a[href]");
        if (
          !link ||
          (link.target && link.target !== "_self") ||
          link.hasAttribute("download")
        )
          return;
        const destination = new URL(link.href, window.location.href);
        if (!["http:", "https:"].includes(destination.protocol)) return;
        if (onNavigationAttempt(destination)) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}
    >
      <DialogHeader className="relative shrink-0 px-5 pt-6 pb-3 text-start sm:px-7">
        <DialogTitle className="text-2xl">{t("settings")}</DialogTitle>
        <DialogDescription>
          {t("auth:account.settings.header.description")}
        </DialogDescription>
        <DialogClose
          render={
            <Button
              variant="ghost"
              size="icon"
              className="absolute end-4 top-4 rounded-full"
            />
          }
        >
          <Icons.X aria-hidden />
          <span className="sr-only">{t("close")}</span>
        </DialogClose>
      </DialogHeader>
      <Tabs
        defaultValue="general"
        className="min-h-0 flex-1 gap-0 overflow-hidden"
      >
        <TabsList
          variant="line"
          className="h-12 w-full shrink-0 justify-start gap-2 overflow-x-auto border-b px-4 sm:gap-4 sm:px-7"
        >
          <TabsTrigger value="general" className="flex-none">
            <Icons.UserRound aria-hidden />
            {t("general")}
          </TabsTrigger>
          <TabsTrigger value="security" className="flex-none">
            <Icons.ShieldCheck aria-hidden />
            {t("security")}
          </TabsTrigger>
          <TabsTrigger value="billing" className="flex-none">
            <Icons.CreditCard aria-hidden />
            {t("billing")}
          </TabsTrigger>
        </TabsList>
        <TabsContent
          value="general"
          keepMounted
          className="min-h-0 overflow-y-auto px-5 py-4 sm:px-7"
        >
          <div className="grid gap-1 [&_[data-slot=card-content]]:mt-0 [&_[data-slot=card-content]]:px-0 [&_[data-slot=card-content]]:pb-2 [&_[data-slot=card-footer]]:min-h-0 [&_[data-slot=card-footer]]:border-0 [&_[data-slot=card-footer]]:bg-transparent [&_[data-slot=card-footer]]:px-0 [&_[data-slot=card-footer]]:py-2 [&_[data-slot=card-header]]:px-0 [&_[data-slot=card-header]]:pt-3 [&_[data-slot=card-header]]:pb-2 [&>[data-slot=card]]:rounded-none [&>[data-slot=card]]:border-0 [&>[data-slot=card]]:border-b [&>[data-slot=card]]:bg-transparent">
            <EditAvatar user={user} compact />
            <EditName user={user} compact onDraftChange={onDraftChange} />
            <LanguageSwitcher compact disabled={dirty || saving} />
            {(dirty || saving) && (
              <p className="text-muted-foreground px-1 text-xs">
                {t("dashboard:user.yovlo.settingsSections.languageLocked")}
              </p>
            )}
            <h2 className="text-destructive mt-1 text-sm font-semibold">
              {t("dashboard:user.yovlo.settingsSections.danger")}
            </h2>
            <div className="bg-destructive/5 border-destructive/20 rounded-xl border p-3 [&>[data-slot=card]]:border-0 [&>[data-slot=card]]:bg-transparent">
              <SettingRow
                title={t("auth:account.delete.title")}
                description={t("auth:account.delete.description")}
              >
                <DeleteAccount user={user} />
              </SettingRow>
            </div>
          </div>
        </TabsContent>
        <TabsContent
          value="security"
          keepMounted
          className="min-h-0 overflow-y-auto px-5 py-4 sm:px-7"
        >
          <SettingRow title={t("email")} description={user.email}>
            <EditEmail user={user} onDraftChange={onDraftChange} />
          </SettingRow>
          <SettingRow
            title={t("password")}
            description={t("auth:account.password.update.description")}
          >
            <EditPassword onDraftChange={onDraftChange} />
          </SettingRow>
          <SettingRow title={t("auth:account.twoFactor.title")}>
            <TwoFactorAuthentication />
          </SettingRow>
          {authConfig.providers.passkey && (
            <SettingRow
              title={t("auth:account.passkeys.title")}
              description={t("auth:account.passkeys.description")}
            >
              <Passkeys />
            </SettingRow>
          )}
          <SettingRow
            title={t("auth:account.accounts.title")}
            description={t("auth:account.accounts.description")}
          >
            <Accounts />
          </SettingRow>
          <SettingRow
            title={t("auth:account.sessions.title")}
            description={t("auth:account.sessions.description")}
          >
            <Sessions />
          </SettingRow>
        </TabsContent>
        <TabsContent
          value="billing"
          className="min-h-0 overflow-y-auto px-5 py-4 sm:px-7"
        >
          <PersonalSettingsBilling user={user} />
        </TabsContent>
      </Tabs>
      <DialogFooter className="bg-muted/25 shrink-0 border-t px-5 py-3 sm:px-7">
        {confirmDiscard ? (
          <div className="flex w-full flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p role="alert" className="text-sm font-medium">
              {t(
                saving
                  ? "dashboard:user.yovlo.settingsSections.saving"
                  : "dashboard:user.yovlo.settingsSections.unsaved",
              )}
            </p>
            <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto sm:shrink-0">
              <Button
                ref={keepEditing}
                variant="outline"
                onClick={onKeepEditing}
              >
                {t("dashboard:user.yovlo.settingsSections.keepEditing")}
              </Button>
              <Button
                variant="destructive"
                disabled={saving}
                onClick={onDiscard}
              >
                {t("dashboard:user.yovlo.settingsSections.discard")}
              </Button>
            </div>
          </div>
        ) : (
          <DialogClose render={<Button variant="outline" />}>
            {t("close")}
          </DialogClose>
        )}
      </DialogFooter>
    </DialogContent>
  );
}
