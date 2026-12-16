import { AdminDashboard } from "@/features/dashboards/admin/admin-dashboard";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AdminDashboardPage() {
  const session = await requireAuthorizedRoles(["SYSTEM_ADMIN"], "/admin");
  const displayName =
    session.user.name ?? session.user.username ?? "Administrator";

  return (
    <PageContainer>
      <PageHeader
        title="System Administration Workspace"
        badge="SYSTEM_ADMIN"
        description={`Welcome, ${displayName}. Monitor system-wide asset inventory, departments, workshop activity, and audit governance.`}
      />
      <AdminDashboard />
    </PageContainer>
  );
}
