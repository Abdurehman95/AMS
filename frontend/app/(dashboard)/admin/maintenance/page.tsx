import { AdminMaintenanceWorkspace } from "@/features/maintenance-work-orders/admin-maintenance-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AdminMaintenancePage() {
  await requireAuthorizedRoles(["SYSTEM_ADMIN"], "/admin/maintenance");

  return (
    <PageContainer>
      <PageHeader
        title="Maintenance Requests & Technician Assignment"
        badge="SYSTEM_ADMIN"
        description="Review submitted maintenance requests, inspect WORKSHOP_TECHNICIAN availability and workload, and assign or reassign repair orders."
      />
      <AdminMaintenanceWorkspace />
    </PageContainer>
  );
}

