import { OrganizationManager } from "@/features/admin-reference/organization-manager";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AdminOrganizationPage() {
  await requireAuthorizedRoles(["SYSTEM_ADMIN"], "/admin/organization");

  return (
    <PageContainer>
      <PageHeader
        title="Departments & Asset Classifications"
        badge="SYSTEM_ADMIN"
        description="Create, edit, and deactivate departments and asset categories in asset-service."
      />
      <OrganizationManager />
    </PageContainer>
  );
}
