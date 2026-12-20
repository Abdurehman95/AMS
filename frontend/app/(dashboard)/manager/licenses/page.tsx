import { ManagerRenewalsWorkspace } from "@/features/software/manager-renewals-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function ManagerLicensesPage() {
  await requireAuthorizedRoles(
    ["AUTHORIZED_MANAGER", "SYSTEM_ADMIN"],
    "/manager/licenses",
  );

  return (
    <PageContainer>
      <PageHeader
        title="Software License Renewal Approvals"
        badge="AUTHORIZED_MANAGER"
        description="Review and authorize software license renewal requests submitted by Asset Officers."
      />
      <ManagerRenewalsWorkspace />
    </PageContainer>
  );
}

