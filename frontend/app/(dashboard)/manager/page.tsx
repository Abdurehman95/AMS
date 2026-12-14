import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { ResponsiveCardGrid } from "@/shared/components/data-display/responsive-card-grid";
import { PageContainer, PageHeader } from "@/shared/layouts";
import { PendingApprovalsWidget } from "@/widgets/pending-approvals/PendingApprovalsWidget";
import { AssetSummaryWidget } from "@/widgets/asset-summary/AssetSummaryWidget";

export default async function ManagerDashboardPage() {
  await requireAuthorizedRoles(["AUTHORIZED_MANAGER", "SYSTEM_ADMIN"], "/manager");

  return (
    <PageContainer>
      <PageHeader
        title="Authorized Manager Approvals Workspace"
        badge="AUTHORIZED_MANAGER"
        description="Transfer approvals, workshop repair approvals, disposal decisions, and management summaries."
      />
      <FeedbackBanner
        tone="info"
        title="Authenticated Workspace Protected (P2)"
        description="Keycloak OIDC session and AUTHORIZED_MANAGER RBAC guard verified. Approval queues connect in P3."
      />
      <ResponsiveCardGrid columns={2}>
        <PendingApprovalsWidget />
        <AssetSummaryWidget />
      </ResponsiveCardGrid>
    </PageContainer>
  );
}
