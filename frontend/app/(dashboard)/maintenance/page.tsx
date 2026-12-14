import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { ResponsiveCardGrid } from "@/shared/components/data-display/responsive-card-grid";
import { PageContainer, PageHeader } from "@/shared/layouts";
import { MaintenanceSummaryWidget } from "@/widgets/maintenance-summary/MaintenanceSummaryWidget";
import { ChartCardContainer } from "@/widgets/charts/ChartCardContainer";

export default async function MaintenanceDashboardPage() {
  await requireAuthorizedRoles(
    ["WORKSHOP_TECHNICIAN", "ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/maintenance",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Internal Workshop Maintenance Workspace"
        badge="WORKSHOP_TECHNICIAN"
        description="Workshop inspections, diagnoses, repair work logs, spare parts consumption, and completion."
      />
      <FeedbackBanner
        tone="info"
        title="Authenticated Workspace Protected (P2)"
        description="Keycloak OIDC session and WORKSHOP_TECHNICIAN RBAC guard verified. Workshop operations connect in P3."
      />
      <ResponsiveCardGrid columns={2}>
        <MaintenanceSummaryWidget />
        <ChartCardContainer
          title="Workshop Turnaround Overview"
          description="Theme-aware chart container reserved for P3+."
        />
      </ResponsiveCardGrid>
    </PageContainer>
  );
}
