import { AuditOversightExplorer } from "@/features/admin-reference/audit-oversight";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AdminAuditPage() {
  await requireAuthorizedRoles(["SYSTEM_ADMIN"], "/admin/audit");

  return (
    <PageContainer>
      <PageHeader
        title="System Audit Oversight"
        badge="SYSTEM_ADMIN"
        description="Inspect cross-service immutable audit logs and user activity trails across Asset-ERP."
      />
      <AuditOversightExplorer />
    </PageContainer>
  );
}
