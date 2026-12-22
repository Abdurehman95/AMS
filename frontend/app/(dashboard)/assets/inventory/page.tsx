import { InventoryAlertsWorkspace } from "@/features/itam-ops/inventory-alerts-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AssetInventoryPage() {
  await requireAuthorizedRoles(
    ["ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/assets/inventory",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Accessories, Consumables & Threshold Alerts"
        badge="ASSET_OFFICER"
        description="Monitor accessory stock quantities, adjust alert thresholds, record checkouts/returns, and respond to low-stock alerts."
      />
      <InventoryAlertsWorkspace />
    </PageContainer>
  );
}

