import { UserAccountsWorkspace } from "@/features/admin-reference/user-accounts-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AdminUsersPage() {
  await requireAuthorizedRoles(["SYSTEM_ADMIN"], "/admin/users");

  return (
    <PageContainer>
      <PageHeader
        title="User Accounts"
        badge="SYSTEM_ADMIN"
        description="Inspect authenticated Keycloak identity metadata, observed audit actors, and backend account provisioning status."
      />
      <UserAccountsWorkspace />
    </PageContainer>
  );
}
