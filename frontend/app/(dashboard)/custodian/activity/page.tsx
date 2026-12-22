import { RecentActivityWorkspace } from "@/features/itam-ops/recent-activity-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function CustodianActivityPage() {
  await requireAuthorizedRoles(["DEPARTMENT_CUSTODIAN"], "/custodian/activity");

  return (
    <PageContainer>
      <PageHeader
        title="My Recent Activity"
        badge="DEPARTMENT_CUSTODIAN"
        description="Own operational events across your assigned assets, custody confirmations, kit issuances, and maintenance requests."
      />
      <RecentActivityWorkspace includeMaintenance />
    </PageContainer>
  );
}

