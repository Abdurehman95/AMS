import { MasterDataWorkspace } from "@/features/admin-reference/master-data-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AdminMasterDataPage() {
  await requireAuthorizedRoles(["SYSTEM_ADMIN"], "/admin/master-data");

  return (
    <PageContainer>
      <PageHeader
        title="Master Data & Reference Catalogs"
        badge="SYSTEM_ADMIN"
        description="Consolidated view of departments, asset classifications, workshop spare parts catalog, and backend domain enums."
      />
      <MasterDataWorkspace />
    </PageContainer>
  );
}
