"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { memo } from "react";

import { hasAdminPermission } from "@workspace/auth";
import { useTranslation } from "@workspace/i18n";
import { Avatar, AvatarFallback, AvatarImage } from "@workspace/ui-web/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuGroup,
} from "@workspace/ui-web/dropdown-menu";
import { Icons } from "@workspace/ui-web/icons";
import { SidebarMenuButton, useSidebar } from "@workspace/ui-web/sidebar";
import { Skeleton } from "@workspace/ui-web/skeleton";

import { pathsConfig } from "~/config/paths";
import { authClient } from "~/lib/auth/client";
import { auth } from "~/modules/auth/lib/api";
import { useToggleTheme } from "~/modules/common/theme";
import { TurboLink } from "~/modules/common/turbo-link";

import type { User } from "@workspace/auth";

interface UserNavigationProps {
  readonly user: User;
  readonly compact?: boolean;
  readonly onSettings?: () => void;
}

export const UserNavigation = memo<UserNavigationProps>(
  ({ user, compact = false, onSettings }) => {
    const { t, i18n } = useTranslation(["common", "auth"]);
    const toggleTheme = useToggleTheme();
    const router = useRouter();
    const { isMobile, setOpenMobile } = useSidebar();
    const { refetch } = authClient.useListOrganizations();

    const signOut = useMutation({
      ...auth.mutations.signOut,
      onSuccess: async () => {
        router.replace(pathsConfig.index);
        router.refresh();
        await refetch();
      },
    });

    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <SidebarMenuButton
              size="lg"
              // Icon only when compact; else the visible name and email name it.
              aria-label={compact ? (user.name ?? user.email) : undefined}
              className={
                compact
                  ? "h-10 justify-center px-0"
                  : "data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
              }
            >
              <Avatar className="size-8">
                <AvatarImage src={user.image ?? undefined} alt="" />
                <AvatarFallback>
                  <Icons.UserRound className="w-5" />
                </AvatarFallback>
              </Avatar>

              <div
                className={
                  compact
                    ? "hidden"
                    : "grid min-w-0 flex-1 text-start text-sm leading-tight"
                }
              >
                {user.name && (
                  <span className="truncate font-medium">{user.name}</span>
                )}
                {user.email && (
                  <span className="truncate text-xs">{user.email}</span>
                )}
              </div>
              {!compact && (
                <Icons.EllipsisVertical className="ms-auto size-4" />
              )}
            </SidebarMenuButton>
          }
        />

        <DropdownMenuContent
          side={isMobile ? "bottom" : i18n.dir() === "rtl" ? "left" : "right"}
          align="end"
          sideOffset={4}
          className="w-60"
        >
          <DropdownMenuGroup>
            <DropdownMenuLabel className="flex items-center gap-2 font-normal">
              <Avatar className="size-8">
                <AvatarImage src={user.image ?? undefined} alt="" />
                <AvatarFallback>
                  <Icons.UserRound className="w-5" />
                </AvatarFallback>
              </Avatar>

              <div className="flex w-full min-w-0 flex-col space-y-1">
                {user.name && (
                  <p className="truncate text-sm leading-none font-medium">
                    {user.name}
                  </p>
                )}
                {user.email && (
                  <p className="text-muted-foreground truncate text-xs leading-none">
                    {user.email}
                  </p>
                )}
              </div>
            </DropdownMenuLabel>
          </DropdownMenuGroup>

          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem
              render={
                <TurboLink
                  href={pathsConfig.dashboard.user.index}
                  className="flex w-full cursor-pointer items-center gap-1.5"
                  onClick={() => setOpenMobile(false)}
                >
                  <Icons.Home className="size-4" />
                  {t("dashboard")}
                </TurboLink>
              }
            />

            <DropdownMenuItem
              render={
                <TurboLink
                  href={pathsConfig.dashboard.user.settings.index}
                  className="flex w-full cursor-pointer items-center gap-1.5"
                  onClick={(event) => {
                    setOpenMobile(false);
                    if (onSettings) {
                      event.preventDefault();
                      onSettings();
                    }
                  }}
                >
                  <Icons.Settings className="size-4" />
                  {t("settings")}
                </TurboLink>
              }
            />
          </DropdownMenuGroup>

          <DropdownMenuSeparator />

          <DropdownMenuGroup>
            <DropdownMenuItem closeOnClick={false} onClick={toggleTheme}>
              <Icons.Moon className="text-muted-foreground size-4 dark:hidden" />
              <Icons.Sun className="text-muted-foreground hidden size-4 dark:block" />
              {t("theme.toggle")}
            </DropdownMenuItem>
          </DropdownMenuGroup>

          {hasAdminPermission(user) && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                render={
                  <TurboLink
                    href={pathsConfig.admin.index}
                    className="flex w-full cursor-pointer items-center gap-1.5"
                  >
                    <Icons.ShieldUser className="size-4" />
                    {t("common:admin")}
                  </TurboLink>
                }
              />
            </>
          )}

          <DropdownMenuSeparator />

          <DropdownMenuItem
            className="flex w-full cursor-pointer items-center gap-1.5"
            onClick={() => signOut.mutate(undefined)}
          >
            <Icons.LogOut className="size-4" />
            {t("logout.cta")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  },
);

export const UserNavigationSkeleton = () => {
  return <Skeleton className="size-10 rounded-full" />;
};

UserNavigation.displayName = "UserNavigation";
