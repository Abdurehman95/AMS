import { DisposalApprovalsWorkspace } from "@/features/approvals/disposal-approvals-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function ManagerDisposalsPage() {
  await requireAuthorizedRoles(
    ["AUTHORIZED_MANAGER", "SYSTEM_ADMIN"],
    "/manager/disposals",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Disposal Authorization Decisions"
        badge="AUTHORIZED_MANAGER"
        description="Review asset disposal requests prior to Asset Officer physical retirement execution."
      />
      <DisposalApprovalsWorkspace />
    </PageContainer>
  );
}
