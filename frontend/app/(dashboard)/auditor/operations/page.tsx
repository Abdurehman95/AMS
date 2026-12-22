import { AuditorOperationsView } from "@/features/itam-ops/itam-ops-tabs";
import { requireAuthorizedRoles } from "@/services/auth-service/session";
import { PageContainer, PageHeader } from "@/shared/layouts";

export default async function AuditorOperationsPage() {
  await requireAuthorizedRoles(
    ["AUDITOR", "AUTHORIZED_MANAGER", "ASSET_OFFICER", "SYSTEM_ADMIN"],
    "/auditor/operations",
  );

  return (
    <PageContainer>
      <PageHeader
        title="ITAM Operations & Oversight"
        badge="AUDITOR"
        description="Read-only inspection of hardware models, physical locations, onboarding kits, employee summaries, offboarding checklists, inventory alerts, and recent activity."
      />
      <AuditorOperationsView />
    </PageContainer>
  );
}

