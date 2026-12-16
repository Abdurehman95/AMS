import { DepartmentsWorkspace } from "@/features/admin-reference/departments-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AdminDepartmentsPage() {
  await requireAuthorizedRoles(["SYSTEM_ADMIN"], "/admin/departments");

  return (
    <PageContainer>
      <PageHeader
        title="Departments Management"
        badge="SYSTEM_ADMIN"
        description="Register, edit, inspect, filter, paginate, and deactivate organizational departments."
      />
      <DepartmentsWorkspace />
    </PageContainer>
  );
}
