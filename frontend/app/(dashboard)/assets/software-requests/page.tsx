import { AssetOfficerSoftwareRequestsWorkspace } from "@/features/software/asset-officer-software-requests-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AssetSoftwareRequestsPage() {
  await requireAuthorizedRoles(
    ["ASSET_OFFICER", "SYSTEM_ADMIN", "AUDITOR"],
    "/assets/software-requests",
  );

  return (
    <PageContainer>
      <PageHeader title="Software Requests" />
      <AssetOfficerSoftwareRequestsWorkspace />
    </PageContainer>
  );
}

