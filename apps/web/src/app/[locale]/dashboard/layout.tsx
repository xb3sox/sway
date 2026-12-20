import { AppProviders } from "~/lib/providers/app-providers";
import { DASHBOARD_NAMESPACES, RouteI18n } from "~/lib/providers/route-i18n";

/** Dashboard strings for the user and organization areas below. */
export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AppProviders>
      <RouteI18n ns={DASHBOARD_NAMESPACES}>{children}</RouteI18n>
    </AppProviders>
  );
}
