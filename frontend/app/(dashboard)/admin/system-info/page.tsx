import { SystemInfoWorkspace } from "@/features/admin-reference/system-info-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AdminSystemInfoPage() {
  await requireAuthorizedRoles(["SYSTEM_ADMIN"], "/admin/system-info");

  return (
    <PageContainer>
      <PageHeader
        title="System Information & Service Health"
        badge="SYSTEM_ADMIN"
        description="Application version, Keycloak identity status, and authorized health probes across microservices."
      />
      <SystemInfoWorkspace />
    </PageContainer>
  );
}
