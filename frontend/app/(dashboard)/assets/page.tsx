import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { ResponsiveCardGrid } from "@/shared/components/data-display/responsive-card-grid";
import { PageContainer, PageHeader } from "@/shared/layouts";
import { AssetSummaryWidget } from "@/widgets/asset-summary/AssetSummaryWidget";
import { ChartCardContainer } from "@/widgets/charts/ChartCardContainer";

export default async function AssetsDashboardPage() {
  await requireAuthorizedRoles(["ASSET_OFFICER", "SYSTEM_ADMIN"], "/assets");

  return (
    <PageContainer>
      <PageHeader
        title="Fixed Asset Management Workspace"
        badge="ASSET_OFFICER"
        description="Receiving qualification, asset registration, documents, assignments, transfers, and disposals."
      />
      <FeedbackBanner
        tone="info"
        title="Authenticated Workspace Protected (P2)"
        description="Keycloak OIDC session and ASSET_OFFICER RBAC guard verified. Fixed asset lifecycle modules connect in P3."
      />
      <ResponsiveCardGrid columns={2}>
        <AssetSummaryWidget />
        <ChartCardContainer
          title="Asset Status Distribution"
          description="Theme-aware visualization container reserved for P3+."
        />
      </ResponsiveCardGrid>
    </PageContainer>
  );
}
