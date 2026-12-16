import { AssetRegisterTable } from "@/features/asset-management/components/asset-register-table";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AuditorAssetsPage() {
  await requireAuthorizedRoles(
    ["AUDITOR", "AUTHORIZED_MANAGER", "ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/auditor/assets",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Asset Register (Read-Only)"
        badge="AUDITOR"
        description="Read-only inspection of registered assets, status, condition, and individual consolidated lifecycle timelines."
      />
      <AssetRegisterTable
        title="Permitted Asset Register"
        description="Read-only register view. Open any asset to review documents, condition changes, and lifecycle timeline."
        detailBaseHref="/auditor/assets"
      />
    </PageContainer>
  );
}
