import { CustodianSummaryView } from "@/features/itam-ops/itam-ops-tabs";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function CustodianSummaryPage() {
  await requireAuthorizedRoles(["DEPARTMENT_CUSTODIAN"], "/custodian/summary");

  return (
    <PageContainer>
      <PageHeader
        title="My Asset Summary, Kits & Return Checklist"
        badge="DEPARTMENT_CUSTODIAN"
        description="Consolidated view of your active hardware assignments, software seats, issued accessories, onboarding kits, and any offboarding return checklist."
      />
      <CustodianSummaryView />
    </PageContainer>
  );
}

