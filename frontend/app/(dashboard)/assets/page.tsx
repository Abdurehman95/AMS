import { AssetOfficerDashboard } from "@/features/dashboards/assets/asset-officer-dashboard";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AssetsDashboardPage() {
  const session = await requireAuthorizedRoles(
    ["ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/assets",
  );
  const displayName =
    session.user.name ?? session.user.username ?? "Asset Officer";

  return (
    <PageContainer>
      <PageHeader
        title="Fixed Asset Management Workspace"
        badge="ASSET_OFFICER"
        description={`Welcome, ${displayName}. Track registered assets, condition statuses, assignments, transfers, and disposals.`}
      />
      <AssetOfficerDashboard />
    </PageContainer>
  );
}
