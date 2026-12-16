import { CustodianDashboard } from "@/features/dashboards/custodian/custodian-dashboard";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function CustodianDashboardPage() {
  const session = await requireAuthorizedRoles(
    ["DEPARTMENT_CUSTODIAN"],
    "/custodian",
  );
  const displayName =
    session.user.name ?? session.user.username ?? "Custodian";

  return (
    <PageContainer>
      <PageHeader
        title="Department Custodian Workspace"
        badge="DEPARTMENT_CUSTODIAN"
        description={`Welcome, ${displayName}. Review assets under your custody, pending assignment confirmations, and related maintenance activity.`}
      />
      <CustodianDashboard custodianSubjectId={session.user.id} />
    </PageContainer>
  );
}
