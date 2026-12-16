import { RoleAssignmentsWorkspace } from "@/features/admin-reference/role-assignments-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AdminRoleAssignmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ userId?: string; actor?: string; roleId?: string }>;
}) {
  await requireAuthorizedRoles(["SYSTEM_ADMIN"], "/admin/role-assignments");
  const params = await searchParams;

  return (
    <PageContainer>
      <PageHeader
        title="User Role Assignments"
        badge="SYSTEM_ADMIN"
        description="Assign roles across the seven Asset-ERP actor categories, preview permission grants, refresh OIDC claims, and inspect audit trails."
      />
      <RoleAssignmentsWorkspace
        initialUserId={params.userId ?? ""}
        initialActor={params.actor ?? ""}
        initialRoleId={params.roleId ?? ""}
      />
    </PageContainer>
  );
}
