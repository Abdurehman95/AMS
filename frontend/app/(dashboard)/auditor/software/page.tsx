import { AssetOfficerSoftwareRequestsWorkspace } from "@/features/software/asset-officer-software-requests-workspace";
import { SoftwareWorkspace } from "@/features/software/software-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AuditorSoftwarePage() {
  await requireAuthorizedRoles(
    ["AUDITOR", "AUTHORIZED_MANAGER", "ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/auditor/software",
  );

  return (
    <PageContainer>
      <PageHeader title="Software License & Compliance Audit" />
      <SoftwareWorkspace mode="auditor" />
      <AssetOfficerSoftwareRequestsWorkspace />
    </PageContainer>
  );
}

