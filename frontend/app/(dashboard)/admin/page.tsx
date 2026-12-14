import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { ResponsiveCardGrid } from "@/shared/components/data-display/responsive-card-grid";
import { PageContainer, PageHeader } from "@/shared/layouts";
import { AssetSummaryWidget } from "@/widgets/asset-summary/AssetSummaryWidget";
import { RecentActivitiesWidget } from "@/widgets/recent-activities/RecentActivitiesWidget";

export default async function AdminDashboardPage() {
  await requireAuthorizedRoles(["SYSTEM_ADMIN"], "/admin");

  return (
    <PageContainer>
      <PageHeader
        title="System Administration Workspace"
        badge="SYSTEM_ADMIN"
        description="Departments, asset categories, spare parts setup, and governance oversight."
      />
      <FeedbackBanner
        tone="info"
        title="Authenticated Workspace Protected (P2)"
        description="Keycloak OIDC session and SYSTEM_ADMIN RBAC guard verified. Admin CRUD modules connect in P3."
      />
      <ResponsiveCardGrid columns={2}>
        <AssetSummaryWidget />
        <RecentActivitiesWidget />
      </ResponsiveCardGrid>
    </PageContainer>
  );
}
