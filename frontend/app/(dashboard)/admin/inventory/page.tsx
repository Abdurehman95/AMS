import { InventoryAlertsWorkspace } from "@/features/itam-ops/inventory-alerts-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AdminInventoryThresholdsPage() {
  await requireAuthorizedRoles(["SYSTEM_ADMIN"], "/admin/inventory");

  return (
    <PageContainer>
      <PageHeader
        title="Inventory Thresholds & Low-Stock Alerts"
        badge="SYSTEM_ADMIN"
        description="Configure minimum quantity alert thresholds for accessories and consumables and monitor system alerts."
      />
      <InventoryAlertsWorkspace />
    </PageContainer>
  );
}

