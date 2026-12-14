import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { ResponsiveCardGrid } from "@/shared/components/data-display/responsive-card-grid";
import { PageContainer, PageHeader } from "@/shared/layouts";
import { AssetSummaryWidget } from "@/widgets/asset-summary/AssetSummaryWidget";
import { MaintenanceSummaryWidget } from "@/widgets/maintenance-summary/MaintenanceSummaryWidget";

export default async function StoreDashboardPage() {
  await requireAuthorizedRoles(["STORE_OFFICER", "SYSTEM_ADMIN"], "/store");

  return (
    <PageContainer>
      <PageHeader
        title="Store Operations Workspace"
        badge="STORE_OFFICER"
        description="Receiving records, received items verification, inventory reports, and spare parts setup."
      />
      <FeedbackBanner
        tone="info"
        title="Authenticated Workspace Protected (P2)"
        description="Keycloak OIDC session and STORE_OFFICER RBAC guard verified. Receiving modules connect in P3."
      />
      <ResponsiveCardGrid columns={2}>
        <AssetSummaryWidget />
        <MaintenanceSummaryWidget />
      </ResponsiveCardGrid>
    </PageContainer>
  );
}
