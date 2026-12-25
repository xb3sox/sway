"use client";

import { useQuery } from "@tanstack/react-query";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { getActivePlan } from "@workspace/billing";
import { useTranslation } from "@workspace/i18n";
import { cn } from "@workspace/ui";
import { Button } from "@workspace/ui-web/button";
import { Dialog, DialogTrigger } from "@workspace/ui-web/dialog";
import { Icons } from "@workspace/ui-web/icons";
import {
  SidebarInset,
  SidebarMenu,
  SidebarMenuItem,
} from "@workspace/ui-web/sidebar";

import { pathsConfig } from "~/config/paths";
import { authClient } from "~/lib/auth/client";
import { billing } from "~/modules/billing/lib/api";
import { DashboardInset } from "~/modules/common/layout/dashboard/inset";
import { ThemeToggle } from "~/modules/common/theme";
import { TurboLink } from "~/modules/common/turbo-link";
import { AccountSwitcher } from "~/modules/organization/account-switcher";
import { UserNavigation } from "~/modules/user/user-navigation";

import { PersonalSettingsDialog } from "./settings-dialog";

import type { User } from "@workspace/auth";
import type {
  DraftField,
  DraftState,
  OnDraftChange,
} from "~/modules/user/settings/draft-state";

const paths = pathsConfig.dashboard.user;

const usePage = () => {
  const pathname = usePathname();
  const params = useParams();
  const prefix = params.locale ? "/" + String(params.locale) : "";
  return prefix && pathname.startsWith(prefix + "/")
    ? pathname.slice(prefix.length)
    : pathname;
};

const navClass =
  "relative flex min-h-14 w-full flex-col items-center justify-center gap-1.5 rounded-xl px-1 py-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring md:min-h-16";
// The page you are on: a bar and bold text (docs/BRAND.md, "Components").
const activeClass =
  "text-foreground font-bold before:bg-primary before:absolute before:inset-x-6 before:top-0 before:h-[3px] before:rounded-full md:before:inset-x-auto md:before:inset-y-4 md:before:start-0 md:before:h-auto md:before:w-[3px]";

function PersonalNav({
  mobile = false,
  openSettings,
}: {
  mobile?: boolean;
  openSettings: boolean;
}) {
  const { t } = useTranslation(["common", "dashboard"]);
  const path = usePage();
  const onSettings = path.startsWith(paths.settings.index);
  const settingsContent = (
    <>
      <Icons.Settings className="size-5" aria-hidden />
      <span>{t("settings")}</span>
    </>
  );
  return (
    <nav
      aria-label={t("dashboard")}
      data-slot={mobile ? "personal-mobile-nav" : "sidebar-content"}
      className={mobile ? "grid grid-cols-3 gap-1" : "grid gap-1.5"}
    >
      <TurboLink
        href={paths.index}
        aria-current={
          path === paths.index && !openSettings ? "page" : undefined
        }
        className={cn(
          navClass,
          path === paths.index && !openSettings && activeClass,
        )}
      >
        <Icons.BarChart3 className="size-5" aria-hidden />
        <span>{t("dashboard:user.yovlo.overview")}</span>
      </TurboLink>
      {onSettings ? (
        <TurboLink
          href={paths.settings.index}
          aria-current="page"
          className={cn(navClass, activeClass)}
        >
          {settingsContent}
        </TurboLink>
      ) : (
        <DialogTrigger
          render={
            <Button
              variant="ghost"
              className={cn(
                navClass,
                "h-auto whitespace-normal",
                openSettings && activeClass,
              )}
            />
          }
        >
          {settingsContent}
        </DialogTrigger>
      )}
      <TurboLink href={pathsConfig.marketing.contact} className={navClass}>
        <Icons.LifeBuoy className="size-5" aria-hidden />
        <span>{t("support")}</span>
      </TurboLink>
    </nav>
  );
}

export function PersonalDashboardShell({
  user,
  children,
}: {
  user: User;
  children: React.ReactNode;
}) {
  const { t } = useTranslation(["common", "billing"]);
  const path = usePage();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [drafts, setDrafts] = useState<Record<DraftField, DraftState>>({
    name: "clean",
    email: "clean",
    password: "clean",
  });
  const draftsRef = useRef(drafts);
  // Set while "Discard unsaved changes?" shows, with where to go afterwards.
  const [discardPrompt, setDiscardPrompt] = useState<{
    destination: URL | null;
  } | null>(null);
  const dirty = Object.values(drafts).some((state) => state === "dirty");
  const saving = Object.values(drafts).some((state) => state === "saving");
  const onDraftChange = useCallback<OnDraftChange>((field, state) => {
    draftsRef.current = { ...draftsRef.current, [field]: state };
    setDrafts((previous) =>
      previous[field] === state ? previous : { ...previous, [field]: state },
    );
  }, []);
  const hasDraft = () =>
    Object.values(draftsRef.current).some((state) => state !== "clean");
  // A browser-level prompt also protects a refresh or a full-document exit.
  useEffect(() => {
    if (!open) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (Object.values(draftsRef.current).some((state) => state !== "clean")) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [open]);
  const requestNavigation = (destination: URL) => {
    if (!hasDraft()) return false;
    setDiscardPrompt({ destination });
    return true;
  };
  const closeSettings = () => {
    if (Object.values(draftsRef.current).includes("saving")) return;
    const destination = discardPrompt?.destination;
    const clean: Record<DraftField, DraftState> = {
      name: "clean",
      email: "clean",
      password: "clean",
    };
    draftsRef.current = clean;
    setDrafts(clean);
    setDiscardPrompt(null);
    setOpen(false);
    if (destination) {
      if (destination.origin === window.location.origin) {
        router.push(
          destination.pathname + destination.search + destination.hash,
        );
      } else {
        window.location.assign(destination.href);
      }
    }
  };
  const { data: organizations } = authClient.useListOrganizations();
  const summary = useQuery(billing.queries.summary.get(user.id));
  const activePlan = getActivePlan(summary.data);
  const onSettings = path.startsWith(paths.settings.index);
  // The settings pages replace the dialog, also after the browser's back button.
  if (onSettings && open) setOpen(false);
  // Nothing left to discard (saved, or typed back): the question goes away.
  if (discardPrompt && !dirty && !saving) setDiscardPrompt(null);
  const handleSettings = onSettings ? undefined : () => setOpen(true);

  return (
    <Dialog
      open={open && !onSettings}
      onOpenChange={(next, details) => {
        if (!next && hasDraft()) {
          details.cancel();
          setDiscardPrompt({ destination: null });
          return;
        }
        setOpen(next);
      }}
    >
      <aside
        data-slot="personal-sidebar"
        className="bg-sidebar text-sidebar-foreground fixed start-0 top-(--banner-height,0px) bottom-(--consent-banner-height,0px) z-20 hidden w-[94px] flex-col gap-6 border-e px-2.5 pt-5 pb-4 md:flex"
      >
        <TurboLink
          href={paths.index}
          aria-label="YOVLO"
          className="flex h-12 items-center justify-center"
        >
          <Icons.Logo className="size-8" aria-hidden />
        </TurboLink>
        <PersonalNav openSettings={open} />
        <div className="mt-auto grid gap-2 border-t pt-3">
          {!!organizations?.length && (
            <div className="[&_[data-slot=sidebar-menu-button]]:justify-center [&_[data-slot=sidebar-menu-button]>div]:hidden [&_[data-slot=sidebar-menu-button]>svg]:hidden">
              <AccountSwitcher user={user} />
            </div>
          )}
          <SidebarMenu>
            <SidebarMenuItem>
              <UserNavigation user={user} compact onSettings={handleSettings} />
            </SidebarMenuItem>
          </SidebarMenu>
          {!summary.isPending && (
            <p className="text-muted-foreground text-center text-[11px] font-medium">
              {t(`billing:plan.${activePlan}.name`)}
            </p>
          )}
        </div>
      </aside>
      <SidebarInset className="w-full min-w-0 pb-[calc(68px+env(safe-area-inset-bottom))] md:ms-[94px] md:pb-0">
        <header className="flex h-14 shrink-0 items-center gap-2 px-4 md:justify-end md:px-7">
          <TurboLink
            href={paths.index}
            aria-label="YOVLO"
            className="me-auto md:hidden"
          >
            <Icons.LogoText className="h-7 w-[74px]" aria-hidden />
          </TurboLink>
          <div className="md:hidden">
            <SidebarMenu>
              <SidebarMenuItem>
                <UserNavigation
                  user={user}
                  compact
                  onSettings={handleSettings}
                />
              </SidebarMenuItem>
            </SidebarMenu>
          </div>
          {!!organizations?.length && (
            <div className="max-w-36 md:hidden">
              <AccountSwitcher user={user} />
            </div>
          )}
          <ThemeToggle />
        </header>
        <DashboardInset className="max-w-[1180px] items-stretch gap-4 px-4 pt-1 pb-6 sm:px-6 lg:px-8 lg:pt-2">
          {children}
        </DashboardInset>
      </SidebarInset>
      <div className="bg-sidebar fixed inset-x-0 bottom-(--consent-banner-height,0px) z-30 border-t px-2 pt-1 pb-[max(4px,env(safe-area-inset-bottom))] md:hidden">
        <PersonalNav mobile openSettings={open} />
      </div>
      {!onSettings && (
        <PersonalSettingsDialog
          user={user}
          onDraftChange={onDraftChange}
          dirty={dirty}
          saving={saving}
          confirmDiscard={discardPrompt !== null}
          onKeepEditing={() => setDiscardPrompt(null)}
          onNavigationAttempt={requestNavigation}
          onDiscard={closeSettings}
        />
      )}
    </Dialog>
  );
}
