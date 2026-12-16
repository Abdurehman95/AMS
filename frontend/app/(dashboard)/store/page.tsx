import { StoreDashboard } from "@/features/dashboards/store/store-dashboard";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function StoreDashboardPage() {
  const session = await requireAuthorizedRoles(
    ["STORE_OFFICER", "SYSTEM_ADMIN"],
    "/store",
  );
  const displayName =
    session.user.name ?? session.user.username ?? "Store Officer";

  return (
    <PageContainer>
      <PageHeader
        title="Store Operations Workspace"
        badge="STORE_OFFICER"
        description={`Welcome, ${displayName}. Monitor purchase and donation receiving records, verification backlog, and spare parts stock.`}
      />
      <StoreDashboard />
    </PageContainer>
  );
}
