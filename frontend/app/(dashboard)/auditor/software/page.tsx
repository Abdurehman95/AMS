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
      <PageHeader
        title="Software License & Compliance Audit"
        badge="AUDITOR"
        description="Read-only inspection of software products, license entitlements, seat allocations, flagged installations, renewals, and asset return logs."
      />
      <SoftwareWorkspace mode="auditor" />
    </PageContainer>
  );
}

