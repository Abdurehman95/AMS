import { AssetCheckInWorkspace } from "@/features/asset-checkin/asset-check-in-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AssetCheckInPage() {
  await requireAuthorizedRoles(
    ["ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/assets/check-in",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Asset Check-In"
        badge="ASSET_OFFICER"
        description="Manually verify returned assets by asset tag, record inspection and acknowledgment, confirm return receipts, and complete readiness or maintenance referral."
      />
      <AssetCheckInWorkspace />
    </PageContainer>
  );
}

