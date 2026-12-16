import { WorkshopOrdersWorkspace } from "@/features/maintenance-work-orders/workshop-orders-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function MaintenanceOrdersPage() {
  await requireAuthorizedRoles(
    ["WORKSHOP_TECHNICIAN", "ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/maintenance/orders",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Internal Workshop Requests & Work Orders"
        badge="WORKSHOP_TECHNICIAN"
        description="Assign internal workshop technicians and progress repair orders from inspection through completion."
      />
      <WorkshopOrdersWorkspace />
    </PageContainer>
  );
}
