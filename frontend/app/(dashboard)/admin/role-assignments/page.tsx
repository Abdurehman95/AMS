import { RoleAssignmentsWorkspace } from "@/features/admin-reference/role-assignments-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AdminRoleAssignmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ userId?: string }>;
}) {
  await requireAuthorizedRoles(["SYSTEM_ADMIN"], "/admin/role-assignments");
  const params = await searchParams;

  return (
    <PageContainer>
      <PageHeader
        title="User Role Assignments"
        badge="SYSTEM_ADMIN"
        description="Verify effective authorization claims, refresh OIDC session tokens, and query per-subject audit activity."
      />
      <RoleAssignmentsWorkspace initialUserId={params.userId ?? ""} />
    </PageContainer>
  );
}
