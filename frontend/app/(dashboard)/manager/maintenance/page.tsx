import { MaintenanceApprovalsWorkspace } from "@/features/approvals/maintenance-approvals-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function ManagerMaintenancePage() {
  await requireAuthorizedRoles(
    ["AUTHORIZED_MANAGER", "SYSTEM_ADMIN"],
    "/manager/maintenance",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Major Maintenance Approvals"
        badge="AUTHORIZED_MANAGER"
        description="Inspect workshop diagnoses and approve or reject major internal repairs."
      />
      <MaintenanceApprovalsWorkspace />
    </PageContainer>
  );
}
