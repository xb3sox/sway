import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getBillingSummaryResponseSchema } from "@workspace/api/schema";
import { handle } from "@workspace/api/utils";
import { Icons } from "@workspace/ui-web/icons";
import { SidebarInset, SidebarProvider } from "@workspace/ui-web/sidebar";

import { pathsConfig } from "~/config/paths";
import { api } from "~/lib/api/server";
import { getSession } from "~/lib/auth/server";
import { getQueryClient } from "~/lib/query/server";
import { billing } from "~/modules/billing/lib/api";
import { DashboardActionBar } from "~/modules/common/layout/dashboard/action-bar";
import { DashboardInset } from "~/modules/common/layout/dashboard/inset";
import { DashboardSidebar } from "~/modules/common/layout/dashboard/sidebar/index";
import { DashboardSidebarSkeleton } from "~/modules/common/layout/dashboard/sidebar/skeleton";

const menu = [
  {
    label: "sway",
    items: [
      {
        title: "today",
        href: pathsConfig.dashboard.user.index,
        icon: <Icons.SunMoon />,
      },
      {
        title: "discover",
        href: pathsConfig.dashboard.user.discover,
        icon: <Icons.Star />,
      },
      {
        title: "conversations",
        href: pathsConfig.dashboard.user.conversations.index,
        icon: <Icons.MessageCircle />,
      },
      {
        title: "dates",
        href: pathsConfig.dashboard.user.dates,
        icon: <Icons.Gift />,
      },
    ],
  },
  {
    label: "account",
    items: [
      {
        title: "settings",
        href: pathsConfig.dashboard.user.settings.index,
        icon: <Icons.Settings />,
        menu: [
          {
            items: [
              {
                title: "general",
                href: pathsConfig.dashboard.user.settings.index,
                icon: <Icons.Settings />,
              },
              {
                title: "sway",
                href: pathsConfig.dashboard.user.settings.sway,
                icon: <Icons.Brain />,
              },
              {
                title: "security",
                href: pathsConfig.dashboard.user.settings.security,
                icon: <Icons.Lock />,
              },
              {
                title: "billing",
                href: pathsConfig.dashboard.user.settings.billing,
                icon: <Icons.CreditCard />,
              },
            ],
          },
        ],
      },
    ],
  },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider>
      <Suspense fallback={<DashboardSidebarSkeleton />}>
        <AuthenticatedSidebar />
      </Suspense>
      <SidebarInset>
        <DashboardActionBar menu={menu} />
        <DashboardInset>{children}</DashboardInset>
      </SidebarInset>
    </SidebarProvider>
  );
}

async function AuthenticatedSidebar() {
  const session = await getSession();

  if (!session?.user) {
    return redirect(pathsConfig.auth.login);
  }

  const { user } = session;

  const queryClient = getQueryClient();

  await queryClient.query({
    ...billing.queries.summary.get(user.id),
    queryFn: () =>
      handle(api.billing.summary.$get, {
        schema: getBillingSummaryResponseSchema,
      })({
        query: {
          referenceId: user.id,
        },
      }),
  });

  // First-run gate: send users through onboarding before the app shell.
  // A failed preferences call (transient 5xx) fails open to the app — an
  // already-onboarded user must never get trapped in onboarding.
  const preferences = await handle(api.sway.preferences.$get, {
    throwOnError: false,
  })({});

  if (preferences && !preferences.preferences) {
    return redirect(pathsConfig.onboarding.index);
  }

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <DashboardSidebar user={user} menu={menu} />
    </HydrationBoundary>
  );
}
