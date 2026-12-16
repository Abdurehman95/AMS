import { WorkshopDashboard } from "@/features/dashboards/maintenance/workshop-dashboard";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function MaintenanceDashboardPage() {
  const session = await requireAuthorizedRoles(
    ["WORKSHOP_TECHNICIAN", "ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/maintenance",
  );
  const displayName =
    session.user.name ?? session.user.username ?? "Workshop Technician";

  return (
    <PageContainer>
      <PageHeader
        title="Internal Workshop Maintenance Workspace"
        badge="WORKSHOP_TECHNICIAN"
        description={`Welcome, ${displayName}. Manage internal workshop inspections, diagnoses, active repair orders, and spare parts stock.`}
      />
      <WorkshopDashboard technicianSubjectId={session.user.id} />
    </PageContainer>
  );
}
