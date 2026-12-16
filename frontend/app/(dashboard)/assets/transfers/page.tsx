import { TransfersWorkspace } from "@/features/asset-transfer/transfers-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AssetTransfersPage() {
  await requireAuthorizedRoles(
    ["ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/assets/transfers",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Asset Transfers"
        badge="ASSET_OFFICER"
        description="Submit departmental transfers and process manager-approved transfers for custodian receipt."
      />
      <TransfersWorkspace />
    </PageContainer>
  );
}
