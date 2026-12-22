import { RecentActivityWorkspace } from "@/features/itam-ops/recent-activity-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function StoreActivityPage() {
  await requireAuthorizedRoles(
    ["STORE_OFFICER", "SYSTEM_ADMIN"],
    "/store/activity",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Receiving Recent Activity"
        badge="STORE_OFFICER"
        description="Timely receiving, verification, and intake activity stream."
      />
      <RecentActivityWorkspace />
    </PageContainer>
  );
}

