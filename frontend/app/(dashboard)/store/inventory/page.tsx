import { InventoryAlertsWorkspace } from "@/features/itam-ops/inventory-alerts-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function StoreInventoryPage() {
  await requireAuthorizedRoles(
    ["STORE_OFFICER", "SYSTEM_ADMIN"],
    "/store/inventory",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Accessories, Consumables & Replenishment"
        badge="STORE_OFFICER"
        description="Record quantity-managed accessory receipts, stock updates, and inspect low-stock alerts."
      />
      <InventoryAlertsWorkspace />
    </PageContainer>
  );
}

