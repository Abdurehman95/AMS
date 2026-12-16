import { AssetRegisterTable } from "@/features/asset-management/components/asset-register-table";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function CustodianAssetsPage() {
  await requireAuthorizedRoles(["DEPARTMENT_CUSTODIAN"], "/custodian/assets");

  return (
    <PageContainer>
      <PageHeader
        title="My Assigned Assets"
        badge="DEPARTMENT_CUSTODIAN"
        description="View fixed assets assigned to your custody and open individual asset records to inspect condition history and documents."
      />
      <AssetRegisterTable
        title="Custodian-Scoped Assets"
        description="Filtered automatically by asset-service to your authenticated Keycloak subject."
        detailBaseHref="/custodian/assets"
        custodianScoped
      />
    </PageContainer>
  );
}
