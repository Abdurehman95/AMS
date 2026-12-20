import { SoftwareWorkspace } from "@/features/software/software-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AssetSoftwarePage() {
  await requireAuthorizedRoles(
    ["ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/assets/software",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Software Licensing, Allocations & Returns"
        badge="ASSET_OFFICER"
        description="Manage software product catalogs, license entitlements, user/device seat allocations, hardware installations, license renewals, and custodian hardware returns."
      />
      <SoftwareWorkspace mode="officer" />
    </PageContainer>
  );
}

