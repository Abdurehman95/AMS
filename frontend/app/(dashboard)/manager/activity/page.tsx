import { RecentActivityWorkspace } from "@/features/itam-ops/recent-activity-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function ManagerActivityPage() {
  await requireAuthorizedRoles(
    ["AUTHORIZED_MANAGER", "SYSTEM_ADMIN"],
    "/manager/activity",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Approvals & Operational Activity"
        badge="AUTHORIZED_MANAGER"
        description="Recent transfer, disposal, renewal, offboarding exception, and asset operational activity within approval scope."
      />
      <RecentActivityWorkspace includeMaintenance />
    </PageContainer>
  );
}

