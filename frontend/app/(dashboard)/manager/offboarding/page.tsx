import { EmployeeSummaryOffboardingWorkspace } from "@/features/itam-ops/employee-summary-offboarding-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function ManagerOffboardingPage() {
  await requireAuthorizedRoles(
    ["AUTHORIZED_MANAGER", "SYSTEM_ADMIN"],
    "/manager/offboarding",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Offboarding Exceptions & Employee Context"
        badge="AUTHORIZED_MANAGER"
        description="Review employee holdings context and authorize missing, damaged, or disputed offboarding return exceptions."
      />
      <EmployeeSummaryOffboardingWorkspace
        mode="manager"
        defaultTab="offboarding"
      />
    </PageContainer>
  );
}

