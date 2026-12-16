import { SparePartsManager } from "@/features/receiving/spare-parts-manager";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function StoreSparePartsPage() {
  await requireAuthorizedRoles(
    ["STORE_OFFICER", "SYSTEM_ADMIN"],
    "/store/spare-parts",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Spare Parts Stock"
        badge="STORE_OFFICER"
        description="Inspect stock balances and register spare parts for internal workshop repair jobs."
      />
      <SparePartsManager />
    </PageContainer>
  );
}
