import { redirect } from "next/navigation";
import { ModuleLauncher } from "@/features/workspace-launcher/module-launcher";
import { requireAuthenticatedSession } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function WorkspacesPage() {
  const session = await requireAuthenticatedSession();

  if (session.user.roles.length === 0) {
    redirect("/unauthorized?reason=no_role");
  }

  const displayName =
    session.user.name ?? session.user.username ?? "Asset-ERP User";

  return (
    <PageContainer>
      <PageHeader
        title="Module Launcher"
        description="Fixed Asset & Internal Workshop Management workspaces authorized by your Keycloak realm roles."
      />
      <ModuleLauncher
        initialRoles={session.user.roles}
        displayName={displayName}
      />
    </PageContainer>
  );
}
