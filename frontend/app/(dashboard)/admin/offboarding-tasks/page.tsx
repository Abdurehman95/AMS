import { OffboardingDeactivationTasksWorkspace } from "@/features/admin/offboarding-deactivation-tasks-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AdminOffboardingTasksPage() {
  await requireAuthorizedRoles(["SYSTEM_ADMIN"], "/admin/offboarding-tasks");

  return (
    <PageContainer>
      <PageHeader title="Offboarding Account Deactivation" />
      <OffboardingDeactivationTasksWorkspace />
    </PageContainer>
  );
}

