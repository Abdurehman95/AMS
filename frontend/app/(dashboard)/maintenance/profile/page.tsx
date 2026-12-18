import { UserProfileWorkspace } from "@/features/profile/components/user-profile-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer } from "@/shared/layouts";

export default async function MaintenanceProfilePage() {
  await requireAuthorizedRoles(
    ["WORKSHOP_TECHNICIAN", "ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/maintenance/profile",
  );

  return (
    <PageContainer>
      <UserProfileWorkspace />
    </PageContainer>
  );
}

