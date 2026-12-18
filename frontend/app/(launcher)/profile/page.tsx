import { redirect } from "next/navigation";
import { UserProfileWorkspace } from "@/features/profile/components/user-profile-workspace";
import { requireAuthenticatedSession } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function ProfilePage() {
  const session = await requireAuthenticatedSession();

  if (session.user.roles.length === 0) {
    redirect("/unauthorized?reason=no_role");
  }

  return (
    <PageContainer>
      <PageHeader
        title="My Profile & Account"
        description="View your Asset-ERP identity, employee record, assigned roles, personal details, and Keycloak password settings."
      />
      <UserProfileWorkspace />
    </PageContainer>
  );
}

