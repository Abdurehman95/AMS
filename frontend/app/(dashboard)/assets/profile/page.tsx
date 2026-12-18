import { UserProfileWorkspace } from "@/features/profile/components/user-profile-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer } from "@/shared/layouts";

export default async function AssetsProfilePage() {
  await requireAuthorizedRoles(
    ["ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/assets/profile",
  );

  return (
    <PageContainer>
      <UserProfileWorkspace />
    </PageContainer>
  );
}

