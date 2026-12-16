import { DisposalsWorkspace } from "@/features/asset-disposal/disposals-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AssetDisposalsPage() {
  await requireAuthorizedRoles(
    ["ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/assets/disposals",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Asset Disposals"
        badge="ASSET_OFFICER"
        description="Draft, submit, and finalize approved asset disposals with formal disposal records."
      />
      <DisposalsWorkspace />
    </PageContainer>
  );
}
