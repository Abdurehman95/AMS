import { AuditorDashboard } from "@/features/dashboards/auditor/auditor-dashboard";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AuditorDashboardPage() {
  const session = await requireAuthorizedRoles(
    ["AUDITOR", "AUTHORIZED_MANAGER", "ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/auditor",
  );
  const displayName =
    session.user.name ?? session.user.username ?? "Auditor";

  return (
    <PageContainer>
      <PageHeader
        title="Audit & Compliance Workspace"
        badge="AUDITOR"
        description={`Welcome, ${displayName}. Perform read-only accountability review across asset lifecycles, reports, and immutable audit logs.`}
      />
      <AuditorDashboard />
    </PageContainer>
  );
}
