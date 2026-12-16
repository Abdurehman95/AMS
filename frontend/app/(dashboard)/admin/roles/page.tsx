import { RoleManagementWorkspace } from "@/features/admin-reference/role-management-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer } from "@/shared/layouts";

export default async function AdminRolesPage() {
  await requireAuthorizedRoles(["SYSTEM_ADMIN"], "/admin/roles");

  return (
    <PageContainer>
      <RoleManagementWorkspace />
    </PageContainer>
  );
}
