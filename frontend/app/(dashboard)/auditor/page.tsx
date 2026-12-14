import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { ResponsiveCardGrid } from "@/shared/components/data-display/responsive-card-grid";
import { PageContainer, PageHeader } from "@/shared/layouts";
import { RecentActivitiesWidget } from "@/widgets/recent-activities/RecentActivitiesWidget";
import { ChartCardContainer } from "@/widgets/charts/ChartCardContainer";

export default async function AuditorDashboardPage() {
  await requireAuthorizedRoles(
    ["AUDITOR", "AUTHORIZED_MANAGER", "ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/auditor",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Audit & Compliance Workspace"
        badge="AUDITOR"
        description="Immutable audit log inspection, entity/user history, and lifecycle compliance reporting."
      />
      <FeedbackBanner
        tone="info"
        title="Authenticated Workspace Protected (P2)"
        description="Keycloak OIDC session and AUDITOR RBAC guard verified. Audit trails connect to reporting-service in P3."
      />
      <ResponsiveCardGrid columns={2}>
        <RecentActivitiesWidget />
        <ChartCardContainer
          title="Audit Event Distribution"
          description="Theme-aware chart container reserved for P3+."
        />
      </ResponsiveCardGrid>
    </PageContainer>
  );
}
