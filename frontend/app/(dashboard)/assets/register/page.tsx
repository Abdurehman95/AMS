import { AssetRegisterTable } from "@/features/asset-management/components/asset-register-table";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AssetRegisterPage() {
  await requireAuthorizedRoles(
    ["ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/assets/register",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Fixed Asset Register"
        badge="ASSET_OFFICER"
        description="Search and filter fixed assets by status, condition, and classification; open any asset to inspect history or manage documents."
      />
      <AssetRegisterTable
        title="Asset Register Catalog"
        description="Authoritative fixed asset records from asset-service (/api/v1/assets)."
        detailBaseHref="/assets"
      />
    </PageContainer>
  );
}
