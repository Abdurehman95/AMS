import { RoleManagementWorkspace } from "@/features/admin-reference/role-management-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AdminRolesPage() {
  await requireAuthorizedRoles(["SYSTEM_ADMIN"], "/admin/roles");

  return (
    <PageContainer>
      <PageHeader
        title="Role Management"
        badge="SYSTEM_ADMIN"
        description="Authoritative seven Asset-ERP Keycloak realm roles, descriptions, workspace routes, and mapped permissions."
      />
      <RoleManagementWorkspace />
    </PageContainer>
  );
}
