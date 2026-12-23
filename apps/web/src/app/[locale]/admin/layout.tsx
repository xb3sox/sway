import { redirect } from "next/navigation";
import { Suspense } from "react";

import { hasAdminPermission } from "@workspace/auth";
import { Icons } from "@workspace/ui-web/icons";
import { SidebarInset, SidebarProvider } from "@workspace/ui-web/sidebar";

import { appConfig } from "~/config/app";
import { pathsConfig } from "~/config/paths";
import { getSession } from "~/lib/auth/server";
import { AppProviders } from "~/lib/providers/app-providers";
import { DASHBOARD_NAMESPACES, RouteI18n } from "~/lib/providers/route-i18n";
import { getSidebarDefaultOpen } from "~/lib/sidebar";
import { DashboardActionBar } from "~/modules/common/layout/dashboard/action-bar";
import { DashboardInset } from "~/modules/common/layout/dashboard/inset";
import { DashboardSidebar } from "~/modules/common/layout/dashboard/sidebar/index";
import { DashboardSidebarSkeleton } from "~/modules/common/layout/dashboard/sidebar/skeleton";
import { TurboLink } from "~/modules/common/turbo-link";

const menu = [
  {
    label: "admin",
    items: [
      {
        title: "home",
        href: pathsConfig.admin.index,
        icon: <Icons.Home />,
      },
      {
        title: "users",
        href: pathsConfig.admin.users.index,
        exact: false,
        icon: <Icons.UsersRound />,
      },
      {
        title: "organizations",
        href: pathsConfig.admin.organizations.index,
        exact: false,
        icon: <Icons.Building />,
      },
      {
        title: "customers",
        href: pathsConfig.admin.customers.index,
        exact: false,
        icon: <Icons.HandCoins />,
      },
    ],
  },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AppProviders>
      <RouteI18n ns={DASHBOARD_NAMESPACES}>
        <SidebarProvider defaultOpen={await getSidebarDefaultOpen()}>
          <Suspense fallback={<DashboardSidebarSkeleton />}>
            <AuthenticatedAdminSidebar />
          </Suspense>
          <SidebarInset>
            <DashboardActionBar menu={menu} />
            <DashboardInset>{children}</DashboardInset>
          </SidebarInset>
        </SidebarProvider>
      </RouteI18n>
    </AppProviders>
  );
}

async function AuthenticatedAdminSidebar() {
  const session = await getSession();

  if (!session?.user) {
    return redirect(pathsConfig.auth.login);
  }

  const { user } = session;

  if (!hasAdminPermission(user)) {
    return redirect(pathsConfig.dashboard.user.index);
  }

  return (
    <DashboardSidebar
      user={user}
      menu={menu}
      header={
        <TurboLink
          href={pathsConfig.index}
          aria-label={appConfig.name}
          className="flex items-center gap-3 p-2 transition-[padding] group-data-[collapsible=icon]:p-0.5"
        >
          <Icons.Logo className="text-primary hidden size-8 group-data-[collapsible=icon]:block" />
          <Icons.LogoText className="text-foreground h-10 w-[88px] group-data-[collapsible=icon]:hidden" />
        </TurboLink>
      }
    />
  );
}
