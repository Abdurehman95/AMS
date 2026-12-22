import { RecentActivityWorkspace } from "@/features/itam-ops/recent-activity-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function MaintenanceActivityPage() {
  await requireAuthorizedRoles(
    ["WORKSHOP_TECHNICIAN", "ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/maintenance/activity",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Maintenance & Workshop Activity"
        badge="WORKSHOP_TECHNICIAN"
        description="Assigned repair work orders, inspection events, spare parts consumption, and related operational activity."
      />
      <RecentActivityWorkspace includeMaintenance />
    </PageContainer>
  );
}

