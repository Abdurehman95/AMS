import { SparePartsManager } from "@/features/receiving/spare-parts-manager";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function MaintenanceSparePartsPage() {
  await requireAuthorizedRoles(
    ["WORKSHOP_TECHNICIAN", "ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/maintenance/spare-parts",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Workshop Spare Parts Stock"
        badge="WORKSHOP_TECHNICIAN"
        description="Monitor internal spare part availability and register parts used during workshop maintenance."
      />
      <SparePartsManager />
    </PageContainer>
  );
}
