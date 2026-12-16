import { AuditorHistoriesWorkspace } from "@/features/reporting/auditor-histories-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AuditorHistoriesPage() {
  await requireAuthorizedRoles(
    ["AUDITOR", "AUTHORIZED_MANAGER", "ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/auditor/histories",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Operational Histories (Read-Only)"
        badge="AUDITOR"
        description="Read-only oversight of assignments, transfers, disposals, and internal workshop maintenance histories."
      />
      <AuditorHistoriesWorkspace />
    </PageContainer>
  );
}
