import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { FeedbackBanner } from "@/shared/components/feedback/feedback-banner";
import { EmptyState } from "@/shared/components/feedback/empty-state";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function CustodianDashboardPage() {
  await requireAuthorizedRoles(["DEPARTMENT_CUSTODIAN"], "/custodian");

  return (
    <PageContainer>
      <PageHeader
        title="Department Custodian Workspace"
        badge="DEPARTMENT_CUSTODIAN"
        description="Pending custody confirmations, transfer receipt confirmations, and maintenance requests."
      />
      <FeedbackBanner
        tone="info"
        title="Authenticated Workspace Protected (P2)"
        description="Keycloak OIDC session and DEPARTMENT_CUSTODIAN RBAC guard verified. Custody confirmations connect in P3."
      />
      <EmptyState
        title="No pending confirmations loaded"
        description="Authenticated session active. Assigned custody records load from /api/v1/assignments/my-pending in P3."
      />
    </PageContainer>
  );
}
