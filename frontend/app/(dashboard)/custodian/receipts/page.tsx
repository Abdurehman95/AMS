import { CustodianReceiptsWorkspace } from "@/features/custodian/custodian-receipts-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function CustodianReceiptsPage() {
  await requireAuthorizedRoles(["DEPARTMENT_CUSTODIAN"], "/custodian/receipts");

  return (
    <PageContainer>
      <PageHeader
        title="Confirm Asset & Transfer Receipts"
        badge="DEPARTMENT_CUSTODIAN"
        description="Confirm custody for newly assigned assets and confirm physical receipt of processed incoming transfers."
      />
      <CustodianReceiptsWorkspace />
    </PageContainer>
  );
}
