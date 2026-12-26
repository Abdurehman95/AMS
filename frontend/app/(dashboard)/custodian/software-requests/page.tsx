import { CustodianSoftwareRequestsWorkspace } from "@/features/software/custodian-software-requests-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function CustodianSoftwareRequestsPage() {
  await requireAuthorizedRoles(
    ["DEPARTMENT_CUSTODIAN"],
    "/custodian/software-requests",
  );

  return (
    <PageContainer>
      <PageHeader title="Software Requests" />
      <CustodianSoftwareRequestsWorkspace />
    </PageContainer>
  );
}

