import { RecentActivityWorkspace } from "@/features/itam-ops/recent-activity-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AssetActivityPage() {
  await requireAuthorizedRoles(
    ["ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/assets/activity",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Asset Operations Recent Activity"
        badge="ASSET_OFFICER"
        description="Operational timeline across asset registrations, assignments, returns, kits, offboarding, location moves, and stock alerts."
      />
      <RecentActivityWorkspace />
    </PageContainer>
  );
}

