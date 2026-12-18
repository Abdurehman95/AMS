import { UserProfileWorkspace } from "@/features/profile/components/user-profile-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer } from "@/shared/layouts";

export default async function StoreProfilePage() {
  await requireAuthorizedRoles(
    ["STORE_OFFICER", "SYSTEM_ADMIN"],
    "/store/profile",
  );

  return (
    <PageContainer>
      <UserProfileWorkspace />
    </PageContainer>
  );
}

