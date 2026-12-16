import { ClassificationsWorkspace } from "@/features/admin-reference/classifications-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AdminClassificationsPage() {
  await requireAuthorizedRoles(["SYSTEM_ADMIN"], "/admin/classifications");

  return (
    <PageContainer>
      <PageHeader
        title="Asset Classifications"
        badge="SYSTEM_ADMIN"
        description="Create, update, filter, paginate, and deactivate fixed asset classification categories."
      />
      <ClassificationsWorkspace />
    </PageContainer>
  );
}
