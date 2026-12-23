import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { redirect } from "next/navigation";

import { getBillingSummaryResponseSchema } from "@workspace/api/schema";
import { handle } from "@workspace/api/utils";
import { SidebarProvider } from "@workspace/ui-web/sidebar";

import { pathsConfig } from "~/config/paths";
import { api } from "~/lib/api/server";
import { getSession } from "~/lib/auth/server";
import { getQueryClient } from "~/lib/query/server";
import { billing } from "~/modules/billing/lib/api";
import { PersonalDashboardShell } from "~/modules/yovlo/dashboard-shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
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

  // Above the page too, not only the sidebar: a page that reads the same
  // query (account deletion) registers it first, and a boundary lower down
  // then hydrates it in an effect. The sidebar was server-rendered without
  // the data and hydrated with it (React #418).
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <SidebarProvider
        style={{ "--sidebar-width": "94px" } as React.CSSProperties}
      >
        <PersonalDashboardShell user={user}>{children}</PersonalDashboardShell>
      </SidebarProvider>
    </HydrationBoundary>
  );
}
