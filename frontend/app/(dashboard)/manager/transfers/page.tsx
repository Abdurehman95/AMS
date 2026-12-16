import { TransferApprovalsWorkspace } from "@/features/approvals/transfer-approvals-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function ManagerTransfersPage() {
  await requireAuthorizedRoles(
    ["AUTHORIZED_MANAGER", "SYSTEM_ADMIN"],
    "/manager/transfers",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Transfer Approval Decisions"
        badge="AUTHORIZED_MANAGER"
        description="Review inter-departmental asset transfer requests and approve or reject with documented justification."
      />
      <TransferApprovalsWorkspace />
    </PageContainer>
  );
}
