import { AuditorReportsWorkspace } from "@/features/reporting/auditor-reports-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AuditorReportsPage() {
  await requireAuthorizedRoles(
    ["AUDITOR", "AUTHORIZED_MANAGER", "ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/auditor/reports",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Compliance Reports & Immutable Audit Logs"
        badge="AUDITOR"
        description="Execute authoritative JSON compliance reports and inspect cross-service audit logs."
      />
      <AuditorReportsWorkspace />
    </PageContainer>
  );
}
