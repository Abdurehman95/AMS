import { OrganizationManager } from "@/features/admin-reference/organization-manager";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AssetClassificationsPage() {
  await requireAuthorizedRoles(
    ["ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/assets/classifications",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Departments & Asset Classifications"
        badge="ASSET_OFFICER"
        description="Manage departments and asset categories used during asset registration and assignments."
      />
      <OrganizationManager />
    </PageContainer>
  );
}
