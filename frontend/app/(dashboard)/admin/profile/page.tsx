import { UserProfileWorkspace } from "@/features/profile/components/user-profile-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer } from "@/shared/layouts";

export default async function AdminProfilePage() {
  await requireAuthorizedRoles(["SYSTEM_ADMIN"], "/admin/profile");

  return (
    <PageContainer>
      <UserProfileWorkspace />
    </PageContainer>
  );
}

