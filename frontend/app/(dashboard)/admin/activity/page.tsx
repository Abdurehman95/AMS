import { RecentActivityWorkspace } from "@/features/itam-ops/recent-activity-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AdminRecentActivityPage() {
  await requireAuthorizedRoles(["SYSTEM_ADMIN"], "/admin/activity");

  return (
    <PageContainer>
      <PageHeader
        title="Recent Operational Activity"
        badge="SYSTEM_ADMIN"
        description="System-wide operational recent activity feed across asset, kit, offboarding, location, threshold, and workshop workflows."
      />
      <RecentActivityWorkspace includeMaintenance />
    </PageContainer>
  );
}

