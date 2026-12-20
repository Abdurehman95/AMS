import { CustodianSoftwareWorkspace } from "@/features/custodian/custodian-software-workspace";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function CustodianSoftwarePage() {
  await requireAuthorizedRoles(["DEPARTMENT_CUSTODIAN"], "/custodian/software");

  return (
    <PageContainer>
      <PageHeader
        title="My Software Seats & Asset Returns"
        badge="DEPARTMENT_CUSTODIAN"
        description="View software licenses and installations linked to your custody scope, and initiate hardware return requests to inventory."
      />
      <CustodianSoftwareWorkspace />
    </PageContainer>
  );
}

