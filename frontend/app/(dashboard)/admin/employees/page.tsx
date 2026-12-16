import { EmployeesWorkspace } from "@/features/admin-reference/employees-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AdminEmployeesPage() {
  await requireAuthorizedRoles(["SYSTEM_ADMIN"], "/admin/employees");

  return (
    <PageContainer>
      <PageHeader
        title="Employees Directory"
        badge="SYSTEM_ADMIN"
        description="Inspect department personnel observed through custody records and review backend employee directory support."
      />
      <EmployeesWorkspace />
    </PageContainer>
  );
}
