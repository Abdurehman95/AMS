import { CustodianRequestsWorkspace } from "@/features/custodian/custodian-requests-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function CustodianRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ assetId?: string; tab?: string }>;
}) {
  await requireAuthorizedRoles(["DEPARTMENT_CUSTODIAN"], "/custodian/requests");
  const params = await searchParams;

  return (
    <PageContainer>
      <PageHeader
        title="Transfer Requests & Issue Reporting"
        badge="DEPARTMENT_CUSTODIAN"
        description="Report maintenance defects to the internal workshop or request departmental asset transfers."
      />
      <CustodianRequestsWorkspace
        initialAssetId={params.assetId}
        initialTab={params.tab}
      />
    </PageContainer>
  );
}
