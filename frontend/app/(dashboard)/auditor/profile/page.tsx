import { UserProfileWorkspace } from "@/features/profile/components/user-profile-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer } from "@/shared/layouts";

export default async function AuditorProfilePage() {
  await requireAuthorizedRoles(
    ["AUDITOR", "AUTHORIZED_MANAGER", "ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/auditor/profile",
  );

  return (
    <PageContainer>
      <UserProfileWorkspace />
    </PageContainer>
  );
}

