import { ManagerDashboard } from "@/features/dashboards/manager/manager-dashboard";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function ManagerDashboardPage() {
  const session = await requireAuthorizedRoles(
    ["AUTHORIZED_MANAGER", "SYSTEM_ADMIN"],
    "/manager",
  );
  const displayName =
    session.user.name ?? session.user.username ?? "Authorized Manager";

  return (
    <PageContainer>
      <PageHeader
        title="Authorized Manager Approvals Workspace"
        badge="AUTHORIZED_MANAGER"
        description={`Welcome, ${displayName}. Review pending asset transfers, major workshop repairs, disposals, and operational oversight summaries.`}
      />
      <ManagerDashboard />
    </PageContainer>
  );
}
